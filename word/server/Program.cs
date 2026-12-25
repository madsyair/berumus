// Serves the add-in's pages to Word on this computer, and registers the add-in for the current user.
//   FormulaInk.exe             serve (started at sign-in)
//   FormulaInk.exe /install    certificate, registration, start
//   FormulaInk.exe /uninstall  undo all of that
// Exit codes of /install: 0 done, 2 the certificate was refused, 1 anything else.
using System;
using System.Collections.Generic;
using System.Diagnostics;
using System.IO;
using System.Linq;
using System.Net;
using System.Net.Security;
using System.Net.Sockets;
using System.Security.Authentication;
using System.Security.Cryptography;
using System.Security.Cryptography.X509Certificates;
using System.Text;
using System.Threading;
using System.Threading.Tasks;
using Microsoft.Win32;

static class Program
{
    const int Port = 44731;
    const string AddinId = "6f0a4c1e-3b52-4e0b-9d5e-7c2a81d6b94f";
    const string Subject = "CN=localhost, O=FormulaInk (this computer only)";
    const string RunKey = @"Software\Microsoft\Windows\CurrentVersion\Run";
    const string AddinsKey = @"Software\Microsoft\Office\16.0\WEF\Developer";
    const string AppName = "FormulaInk";
    static readonly string Home = AppDomain.CurrentDomain.BaseDirectory;
    static readonly string Web = Path.GetFullPath(Path.Combine(Home, "web")) + Path.DirectorySeparatorChar;

    static int Main(string[] args)
    {
        string mode = args.Length > 0 ? args[0].ToLowerInvariant() : "";
        try
        {
            if (mode == "/install") return Install();
            if (mode == "/uninstall") { Uninstall(); return 0; }
            return Serve();
        }
        catch (Exception e)
        {
            Log(e.ToString());
            return 1;
        }
    }

    static void Log(string text)
    {
        try { File.WriteAllText(Path.Combine(Home, "error.log"), DateTime.Now.ToString("s") + " " + text); }
        catch (IOException) { }
        catch (UnauthorizedAccessException) { }
    }

    // ---------------------------------------------------------------- registration

    static int Install()
    {
        StopServers();
        if (Certificate() == null)
        {
            RemoveCertificates();
            if (!CreateCertificate()) return 2;
        }
        string exe = Process.GetCurrentProcess().MainModule.FileName;
        using (var run = Registry.CurrentUser.CreateSubKey(RunKey)) run.SetValue(AppName, "\"" + exe + "\"");
        using (var addins = Registry.CurrentUser.CreateSubKey(AddinsKey)) addins.SetValue(AddinId, Path.Combine(Home, "manifest.xml"));
        Process.Start(new ProcessStartInfo(exe) { UseShellExecute = false, WorkingDirectory = Home });
        return 0;
    }

    static void Uninstall()
    {
        StopServers();
        using (var run = Registry.CurrentUser.OpenSubKey(RunKey, true)) if (run != null) run.DeleteValue(AppName, false);
        using (var addins = Registry.CurrentUser.OpenSubKey(AddinsKey, true))
        {
            if (addins != null)
            {
                addins.DeleteValue(AddinId, false);
                addins.DeleteSubKeyTree(AddinId, false);
            }
        }
        RemoveCertificates();
    }

    /// <summary>End other copies started from this same file.</summary>
    static void StopServers()
    {
        var me = Process.GetCurrentProcess();
        foreach (var p in Process.GetProcessesByName(me.ProcessName).Where(p => p.Id != me.Id))
        {
            try
            {
                if (!string.Equals(p.MainModule.FileName, me.MainModule.FileName, StringComparison.OrdinalIgnoreCase)) continue;
                p.Kill();
                p.WaitForExit(5000);
            }
            catch (System.ComponentModel.Win32Exception) { }
            catch (InvalidOperationException) { }
        }
    }

    // ---------------------------------------------------------------- certificate

    static List<X509Certificate2> Ours(StoreName name)
    {
        var store = new X509Store(name, StoreLocation.CurrentUser);
        store.Open(OpenFlags.ReadOnly);
        try { return store.Certificates.Cast<X509Certificate2>().Where(c => c.Subject.Contains("O=FormulaInk (this computer only)")).ToList(); }
        finally { store.Close(); }
    }

    /// <summary>Our certificate, when it is usable and trusted; else null.</summary>
    static X509Certificate2 Certificate()
    {
        var trusted = Ours(StoreName.Root).Select(c => c.Thumbprint).ToList();
        return Ours(StoreName.My).FirstOrDefault(c => c.HasPrivateKey && c.NotAfter > DateTime.Now.AddDays(30) && trusted.Contains(c.Thumbprint));
    }

    /// <summary>A certificate for "localhost" only, not an authority.  Its key never leaves this Windows account.</summary>
    static bool CreateCertificate()
    {
        using (var rsa = RSA.Create())
        {
            rsa.KeySize = 2048;
            var request = new CertificateRequest(Subject, rsa, HashAlgorithmName.SHA256, RSASignaturePadding.Pkcs1);
            request.CertificateExtensions.Add(new X509BasicConstraintsExtension(false, false, 0, true));
            request.CertificateExtensions.Add(new X509KeyUsageExtension(X509KeyUsageFlags.DigitalSignature | X509KeyUsageFlags.KeyEncipherment, true));
            request.CertificateExtensions.Add(new X509EnhancedKeyUsageExtension(new OidCollection { new Oid("1.3.6.1.5.5.7.3.1") }, false));
            var names = new SubjectAlternativeNameBuilder();
            names.AddDnsName("localhost");
            request.CertificateExtensions.Add(names.Build());
            using (var made = request.CreateSelfSigned(DateTimeOffset.Now.AddDays(-1), DateTimeOffset.Now.AddYears(10)))
            {
                // Through PFX, so that Windows keeps the key for later sessions (not exportable).
                string password = Guid.NewGuid().ToString("N");
                var kept = new X509Certificate2(made.Export(X509ContentType.Pfx, password), password,
                    X509KeyStorageFlags.PersistKeySet | X509KeyStorageFlags.UserKeySet);
                Add(StoreName.My, kept);
                try { Add(StoreName.Root, new X509Certificate2(made.Export(X509ContentType.Cert))); } // Windows asks here
                catch (CryptographicException)
                {
                    RemoveCertificates();
                    return false;
                }
            }
        }
        return Certificate() != null;
    }

    static void Add(StoreName name, X509Certificate2 certificate)
    {
        var store = new X509Store(name, StoreLocation.CurrentUser);
        store.Open(OpenFlags.ReadWrite);
        try { store.Add(certificate); }
        finally { store.Close(); }
    }

    static void RemoveCertificates()
    {
        foreach (var name in new[] { StoreName.My, StoreName.Root })
        {
            foreach (var c in Ours(name))
            {
                var store = new X509Store(name, StoreLocation.CurrentUser);
                store.Open(OpenFlags.ReadWrite);
                try { store.Remove(c); }
                catch (CryptographicException) { } // the person answered No
                finally { store.Close(); }
            }
        }
    }

    // ---------------------------------------------------------------- server

    static readonly Dictionary<string, string> Types = new Dictionary<string, string>(StringComparer.OrdinalIgnoreCase)
    {
        { ".html", "text/html; charset=utf-8" }, { ".js", "text/javascript; charset=utf-8" }, { ".mjs", "text/javascript; charset=utf-8" },
        { ".css", "text/css; charset=utf-8" }, { ".png", "image/png" }, { ".json", "application/json" }, { ".wasm", "application/wasm" }, { ".woff2", "font/woff2" }, { ".otf", "font/otf" },
        { ".onnx", "application/octet-stream" },
    };

    static int Serve()
    {
        bool first;
        using (new Mutex(true, "Local\\" + AppName, out first))
        {
            if (!first) return 0;
            var certificate = Certificate();
            if (certificate == null) { Log("The certificate is missing. Run the installer again."); return 1; }
            var listeners = new List<TcpListener>();
            foreach (var address in new[] { IPAddress.Loopback, IPAddress.IPv6Loopback }) // this computer only
            {
                try
                {
                    var l = new TcpListener(address, Port);
                    l.Start();
                    listeners.Add(l);
                }
                catch (SocketException e) { if (address.Equals(IPAddress.Loopback)) throw new IOException("Port " + Port + " is in use.", e); }
            }
            Task.WaitAll(listeners.Select(l => Accept(l, certificate)).ToArray());
            return 0;
        }
    }

    static async Task Accept(TcpListener listener, X509Certificate2 certificate)
    {
        while (true)
        {
            TcpClient client;
            try { client = await listener.AcceptTcpClientAsync().ConfigureAwait(false); }
            catch (SocketException) { continue; }
            _ = Task.Run(() => Handle(client, certificate));
        }
    }

    static async Task Handle(TcpClient client, X509Certificate2 certificate)
    {
        using (client)
        {
            try
            {
                client.ReceiveTimeout = client.SendTimeout = 30000;
                using (var stream = new SslStream(client.GetStream(), false))
                {
                    var hello = stream.AuthenticateAsServerAsync(certificate, false, SslProtocols.None, false);
                    if (await Task.WhenAny(hello, Task.Delay(10000)).ConfigureAwait(false) != hello) return;
                    await hello.ConfigureAwait(false);
                    await Answer(stream).ConfigureAwait(false);
                }
            }
            catch (IOException) { }
            catch (AuthenticationException) { }
            catch (ObjectDisposedException) { }
            catch (Exception e) { Log(e.ToString()); }
        }
    }

    static async Task Answer(Stream stream)
    {
        var lines = await ReadHead(stream).ConfigureAwait(false);
        if (lines == null) return;
        string[] first = lines[0].Split(' ');
        string host = lines.Skip(1).Where(l => l.StartsWith("Host:", StringComparison.OrdinalIgnoreCase)).Select(l => l.Substring(5).Trim()).FirstOrDefault();
        bool head = first[0] == "HEAD";
        if (first.Length < 3 || (first[0] != "GET" && !head)) { await Send(stream, "405 Method Not Allowed", null, true).ConfigureAwait(false); return; }
        if (!string.Equals(host, "localhost:" + Port, StringComparison.OrdinalIgnoreCase)) { await Send(stream, "403 Forbidden", null, true).ConfigureAwait(false); return; }
        string path = Uri.UnescapeDataString(first[1].Split('?', '#')[0]).TrimStart('/');
        if (path.Length == 0) path = "index.html";
        string file = null;
        if (path.IndexOfAny(Path.GetInvalidPathChars()) < 0 && path.IndexOf(':') < 0)
        {
            string full = Path.GetFullPath(Path.Combine(Web, path.Replace('/', Path.DirectorySeparatorChar)));
            if (full.StartsWith(Web, StringComparison.OrdinalIgnoreCase) && Types.ContainsKey(Path.GetExtension(full)) && File.Exists(full)) file = full;
        }
        await Send(stream, file == null ? "404 Not Found" : "200 OK", file, head).ConfigureAwait(false);
    }

    static async Task<string[]> ReadHead(Stream stream)
    {
        var buffer = new byte[16384];
        int n = 0;
        while (n < buffer.Length)
        {
            var read = stream.ReadAsync(buffer, n, buffer.Length - n);
            if (await Task.WhenAny(read, Task.Delay(30000)).ConfigureAwait(false) != read) return null;
            int got = await read.ConfigureAwait(false);
            if (got == 0) return null;
            n += got;
            string text = Encoding.ASCII.GetString(buffer, 0, n);
            int end = text.IndexOf("\r\n\r\n", StringComparison.Ordinal);
            if (end >= 0) return text.Substring(0, end).Split(new[] { "\r\n" }, StringSplitOptions.None);
        }
        return null;
    }

    static async Task Send(Stream stream, string status, string file, bool headOnly)
    {
        using (var body = file == null ? null : new FileStream(file, FileMode.Open, FileAccess.Read, FileShare.Read, 65536, true))
        {
            string head = "HTTP/1.1 " + status + "\r\nContent-Length: " + (body == null ? 0 : body.Length) +
                (file == null ? "" : "\r\nContent-Type: " + Types[Path.GetExtension(file)]) +
                "\r\nCache-Control: no-cache\r\nX-Content-Type-Options: nosniff\r\nConnection: close\r\n\r\n";
            byte[] bytes = Encoding.ASCII.GetBytes(head);
            await stream.WriteAsync(bytes, 0, bytes.Length).ConfigureAwait(false);
            if (body != null && !headOnly) await body.CopyToAsync(stream, 65536).ConfigureAwait(false);
            await stream.FlushAsync().ConfigureAwait(false);
        }
    }
}
