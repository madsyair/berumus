// Registers the add-in with Word for the current Windows user, as Word expects of COM add-ins.
//   Berumus.exe             open Word with Berumus, and repair what keeps it out (Activation.cs); exit code 2 if it stayed out
//   Berumus.exe /check      write %LOCALAPPDATA%\Berumus\check.txt, for questions about that
//   Berumus.exe /ready LEVEL  for the installers: Word closed; exit code 1 to stop.  LEVEL as below
//   Berumus.exe /install    exit code 0 done, 3 done but the WebView2 Runtime is missing, 1 failed (see error.log)
//   Berumus.exe /uninstall
// For the MSI (setup/word.wxs), where LEVEL is its UILevel; from 5 on somebody sees the questions:
//   Berumus.exe /takeover LEVEL    before anything is installed: Word closed, what the .exe installers left taken over
//   Berumus.exe /msi LEVEL         /install, the fonts made known, and a question about the runtime instead of exit code 3
//   Berumus.exe /remove            /uninstall, and settings and favourites deleted
using System;
using System.Diagnostics;
using System.IO;
using System.Linq;
using System.Reflection;
using System.Runtime.InteropServices;
using System.Security.Cryptography;
using System.Security.Cryptography.X509Certificates;
using System.Security.Principal;
using System.Threading;
using Microsoft.Win32;

static partial class Program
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
            bool seen = args.Length > 1 && args[1] == "5";
            if (mode == "/ready") return Ready(seen) ? 0 : 1;
            if (mode == "/takeover") { if (!Ready(seen)) return 1602; TakeOver(); return 0; }
            if (mode == "/msi") return InstallFromMsi(seen);
            if (mode == "/remove") { Unregister(); RemoveOldVersion(); RemoveSettings(); return 0; }
            if (mode == "/uninstall") { Unregister(); RemoveOldVersion(); return 0; }
            if (mode == "/starts") return Starts();
            if (mode == "/check") { Report(new System.Collections.Generic.List<string>()); return 0; }
            return Open();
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
        SwitchOn();
        Register();
        AddShortcut();
        // Does Windows find and start what was registered?  If this runs as administrator but Word will not, there is no telling.
        if (!Elevated || AlwaysElevated)
        {
            string answer = StartsElsewhere();
            if (answer != "starts") throw new InvalidOperationException(answer);
        }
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
                        s.SetValue("CodeBase", "file:///" + file.Replace('\\', '/')); // as it is: .NET does not find a folder written with %20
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

    /// <summary>What Windows holds on to for a moment is tried again, or the installation would end half done.</summary>
    static void Unregister()
    {
        Try(() => EachView(user =>
        {
            foreach (var c in Classes)
            {
                user.DeleteSubKeyTree(@"Software\Classes\" + c[0], false);
                user.DeleteSubKeyTree(@"Software\Classes\CLSID\" + c[2], false);
            }
        }));
        Registry.CurrentUser.DeleteSubKeyTree(AddInKey, false);
        using (var k = Registry.CurrentUser.OpenSubKey(Resiliency + @"\DoNotDisableAddinList", true)) if (k != null) k.DeleteValue(AddInName, false);
        Try(() => File.Delete(Shortcut));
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

    // ---------------------------------------------------------------- the MSI

    [DllImport("user32.dll", CharSet = CharSet.Unicode)] static extern int MessageBox(IntPtr owner, string text, string title, int kind);
    [DllImport("user32.dll")] static extern IntPtr SendMessageTimeout(IntPtr to, int message, IntPtr w, IntPtr l, int flags, int time, out IntPtr result);
    [DllImport("gdi32.dll", CharSet = CharSet.Unicode)] static extern int AddFontResource(string file);

    static readonly string Local = Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData);
    const string Uninstalls = @"Software\Microsoft\Windows\CurrentVersion\Uninstall\";

    static bool Ask(string english, string indonesian, int kind)
    {
        const int foreground = 0x10000, topmost = 0x40000, yes = 6, ok = 1;
        int answer = MessageBox(IntPtr.Zero, Indonesian ? indonesian : english, "Berumus", kind | foreground | topmost);
        return answer == yes || answer == ok;
    }

    static int InstallFromMsi(bool seen)
    {
        int result = Install();
        IntPtr none;
        foreach (var f in new[] { "latinmodern-math.otf", "STIX2Math.otf", "texgyretermes-math.otf", "texgyrepagella-math.otf", "texgyreschola-math.otf", "texgyrebonum-math.otf" })
        {
            string file = Path.Combine(Local, @"Microsoft\Windows\Fonts", f);
            if (File.Exists(file)) AddFontResource(file);
        }
        SendMessageTimeout(new IntPtr(0xffff), 0x1D, IntPtr.Zero, IntPtr.Zero, 2, 2000, out none); // WM_FONTCHANGE to all
        if (result == 3 && seen && Ask("Berumus is installed, but its editor needs the free Microsoft Edge WebView2 Runtime. Open Microsoft's download page?",
            "Berumus sudah terpasang, tetapi editornya membutuhkan Microsoft Edge WebView2 Runtime yang gratis. Buka halaman unduhan Microsoft?", 0x44))
            Process.Start(new ProcessStartInfo("https://go.microsoft.com/fwlink/p/?LinkId=2124703") { UseShellExecute = true });
        return 0;
    }

    /// <summary>What setup/installer.nsi does at its start, and the same for Berumus itself when its .exe installed it:
    /// the MSI uses the same folder, so that one's uninstaller must not stay behind.</summary>
    static void TakeOver()
    {
        string programs = Path.Combine(Local, "Programs"), home = Path.Combine(programs, "Berumus"), old = Path.Combine(programs, "FormulaInk");
        using (var k = Registry.CurrentUser.OpenSubKey(@"Software\FormulaInk"))
        {
            var language = k == null ? null : k.GetValue("Language") as string;
            if (!string.IsNullOrEmpty(language))
                using (var n = Registry.CurrentUser.CreateSubKey(@"Software\Berumus")) n.SetValue("Language", language);
        }
        Registry.CurrentUser.DeleteSubKeyTree(@"Software\FormulaInk", false);
        foreach (var p in Process.GetProcessesByName("FormulaInk")) // up to 1.3.0 it kept running
            Try(() => { p.Kill(); p.WaitForExit(5000); });
        string settings = Path.Combine(Local, "FormulaInk"), here = Path.Combine(Local, "Berumus");
        if (Directory.Exists(settings) && !Directory.Exists(here)) Try(() => Directory.Move(settings, here));
        foreach (var folder in new[] { Path.Combine(programs, "EquationsForWord"), old })
        {
            string uninstaller = Path.Combine(folder, "Uninstall.exe");
            if (!File.Exists(uninstaller)) continue;
            Try(() => { using (var p = Process.Start(new ProcessStartInfo(uninstaller, "/S _?=" + folder) { UseShellExecute = false })) p.WaitForExit(); });
            Try(() => File.Delete(uninstaller));
            Try(() => Directory.Delete(folder));
        }
        if (!File.Exists(Path.Combine(home, "Uninstall.exe"))) return;
        Unregister();
        Try(() => Directory.Delete(home, true));
        Registry.CurrentUser.DeleteSubKeyTree(Uninstalls + "Berumus", false);
    }

    static void RemoveSettings()
    {
        Registry.CurrentUser.DeleteSubKeyTree(@"Software\Berumus", false);
        string folder = Path.Combine(Local, "Berumus");
        if (Directory.Exists(folder)) Try(() => Directory.Delete(folder, true));
    }

    /// <summary>Windows may hold on to files for a moment, above all on ARM.</summary>
    static void Try(Action job)
    {
        for (int i = 0; i < 10; i++)
            try { job(); return; }
            catch (Exception e) when (e is IOException || e is UnauthorizedAccessException || e is InvalidOperationException || e is System.ComponentModel.Win32Exception) { Thread.Sleep(500); }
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
