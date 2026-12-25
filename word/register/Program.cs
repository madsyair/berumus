// Registers the add-in with Word for the current Windows user, as Word expects of COM add-ins.
//   Berumus.exe             open Word
//   Berumus.exe /install    exit code 0 done, 3 done but the WebView2 Runtime is missing, 1 failed (see error.log)
//   Berumus.exe /uninstall
using System;
using System.Diagnostics;
using System.IO;
using System.Linq;
using System.Reflection;
using System.Security.Cryptography;
using System.Security.Cryptography.X509Certificates;
using System.Security.Principal;
using Microsoft.Win32;

static class Program
{
    const string AddInName = "Berumus.AddIn", Library = "Berumus.AddIn.dll";
    const string AddInKey = @"Software\Microsoft\Office\Word\Addins\" + AddInName;
    const string Resiliency = @"Software\Microsoft\Office\16.0\Word\Resiliency";
    /// <summary>name in the registry, class, id; the ids stand in the source of the add-in too</summary>
    static readonly string[][] Classes =
    {
        new[] { AddInName, "Berumus.AddIn", "{2EFF51DF-016D-4D8D-9DBB-C50FC0F417F8}" },
        new[] { "Berumus.Pane", "Berumus.Pane", "{D15664A1-2C24-40A9-9704-24962A4D9C64}" },
    };
    static readonly string Home = AppDomain.CurrentDomain.BaseDirectory;

    static int Main(string[] args)
    {
        string mode = args.Length > 0 ? args[0].ToLowerInvariant() : "";
        try
        {
            if (mode == "/install") return Install();
            if (mode == "/uninstall") { Unregister(); RemoveOldVersion(); return 0; }
            Process.Start(new ProcessStartInfo("winword.exe") { UseShellExecute = true });
            return 0;
        }
        catch (Exception e)
        {
            try { File.WriteAllText(Path.Combine(Home, "error.log"), DateTime.Now.ToString("s") + " " + e); }
            catch (IOException) { }
            catch (UnauthorizedAccessException) { }
            return 1;
        }
    }

    static int Install()
    {
        Unregister();
        RemoveOldVersion();
        Register();
        // Does Windows find and start what was registered?  If this runs as administrator but Word will not, there is no telling.
        foreach (var c in Elevated && !AlwaysElevated ? new string[0][] : Classes)
            if (Activator.CreateInstance(Type.GetTypeFromProgID(c[0], true)) == null) throw new InvalidOperationException(c[0]);
        return HasWebView() ? 0 : 3;
    }

    // ---------------------------------------------------------------- registration

    static readonly bool Elevated = new WindowsPrincipal(WindowsIdentity.GetCurrent()).IsInRole(WindowsBuiltInRole.Administrator);

    /// <summary>With user account control switched off every program of an administrator is elevated, Word too.</summary>
    static bool AlwaysElevated
    {
        get
        {
            using (var k = Registry.LocalMachine.OpenSubKey(@"Software\Microsoft\Windows\CurrentVersion\Policies\System"))
                return Elevated && k != null && Equals(k.GetValue("EnableLUA"), 0);
        }
    }

    /// <summary>The part of the registry for this user, for 64-bit and for 32-bit Word.  Elevated programs only look at the
    /// part for the whole computer, so there too when Word is always one.</summary>
    static void EachView(Action<RegistryKey> job)
    {
        foreach (var hive in AlwaysElevated ? new[] { RegistryHive.CurrentUser, RegistryHive.LocalMachine } : new[] { RegistryHive.CurrentUser })
            foreach (var view in Environment.Is64BitOperatingSystem ? new[] { RegistryView.Registry64, RegistryView.Registry32 } : new[] { RegistryView.Registry32 })
                using (var root = RegistryKey.OpenBaseKey(hive, view)) job(root);
    }

    static void Register()
    {
        string file = Path.Combine(Home, Library), assembly = AssemblyName.GetAssemblyName(file).FullName;
        EachView(user =>
        {
            foreach (var c in Classes)
            {
                using (var k = user.CreateSubKey(@"Software\Classes\" + c[0]))
                {
                    k.SetValue("", "Berumus");
                    using (var id = k.CreateSubKey("CLSID")) id.SetValue("", c[2]);
                }
                using (var k = user.CreateSubKey(@"Software\Classes\CLSID\" + c[2]))
                {
                    k.SetValue("", "Berumus");
                    using (var id = k.CreateSubKey("ProgId")) id.SetValue("", c[0]);
                    using (var s = k.CreateSubKey("InprocServer32"))
                    {
                        s.SetValue("", "mscoree.dll");
                        s.SetValue("ThreadingModel", "Both");
                        s.SetValue("Class", c[1]);
                        s.SetValue("Assembly", assembly);
                        s.SetValue("RuntimeVersion", "v4.0.30319");
                        s.SetValue("CodeBase", new Uri(file).AbsoluteUri);
                    }
                }
            }
        });
        using (var k = Registry.CurrentUser.CreateSubKey(AddInKey))
        {
            k.SetValue("FriendlyName", "Berumus");
            k.SetValue("Description", "Equation editor");
            k.SetValue("LoadBehavior", 3, RegistryValueKind.DWord); // load when Word starts
        }
        // Word switches an add-in off after a slow start or a crash of its own; this is its list of exceptions.
        using (var k = Registry.CurrentUser.CreateSubKey(Resiliency + @"\DoNotDisableAddinList")) k.SetValue(AddInName, 1, RegistryValueKind.DWord);
    }

    static void Unregister()
    {
        EachView(user =>
        {
            foreach (var c in Classes)
            {
                user.DeleteSubKeyTree(@"Software\Classes\" + c[0], false);
                user.DeleteSubKeyTree(@"Software\Classes\CLSID\" + c[2], false);
            }
        });
        Registry.CurrentUser.DeleteSubKeyTree(AddInKey, false);
        using (var k = Registry.CurrentUser.OpenSubKey(Resiliency + @"\DoNotDisableAddinList", true)) if (k != null) k.DeleteValue(AddInName, false);
    }

    /// <summary>The editor is shown by the browser engine that Windows 11 and Microsoft 365 bring along.</summary>
    static bool HasWebView()
    {
        const string id = @"Microsoft\EdgeUpdate\Clients\{F3017226-FE2A-4295-8BDF-00C3A9A7E4C5}";
        var places = new[] { Tuple.Create(RegistryHive.LocalMachine, RegistryView.Registry32), Tuple.Create(RegistryHive.LocalMachine, RegistryView.Default),
            Tuple.Create(RegistryHive.CurrentUser, RegistryView.Default) };
        return places.Any(p =>
        {
            using (var root = RegistryKey.OpenBaseKey(p.Item1, p.Item2))
            using (var k = root.OpenSubKey(@"Software\" + id))
            {
                var version = k == null ? null : k.GetValue("pv") as string;
                return !string.IsNullOrEmpty(version) && version != "0.0.0.0";
            }
        });
    }

    // ---------------------------------------------------------------- FormulaInk

    /// <summary>Up to 1.4.1 this program was called FormulaInk.  Its uninstaller has run already; this takes away what may be left.
    /// Up to 1.3.0 it was a web add-in: a small server, its certificate and an entry among Word's developer add-ins.</summary>
    static void RemoveOldVersion()
    {
        Registry.CurrentUser.DeleteSubKeyTree(@"Software\Microsoft\Office\Word\Addins\FormulaInk.AddIn", false);
        const string id = "6f0a4c1e-3b52-4e0b-9d5e-7c2a81d6b94f";
        using (var k = Registry.CurrentUser.OpenSubKey(@"Software\Microsoft\Windows\CurrentVersion\Run", true)) if (k != null) k.DeleteValue("FormulaInk", false);
        using (var k = Registry.CurrentUser.OpenSubKey(@"Software\Microsoft\Office\16.0\WEF\Developer", true))
            if (k != null)
            {
                k.DeleteValue(id, false);
                k.DeleteSubKeyTree(id, false);
            }
        foreach (var name in new[] { StoreName.Root, StoreName.My })
        {
            var store = new X509Store(name, StoreLocation.CurrentUser);
            store.Open(OpenFlags.ReadWrite);
            try
            {
                foreach (var c in store.Certificates.Cast<X509Certificate2>().Where(c => c.Subject.Contains("O=FormulaInk (this computer only)")).ToList())
                    try { store.Remove(c); } // Windows asks
                    catch (CryptographicException) { }
            }
            finally { store.Close(); }
        }
    }
}
