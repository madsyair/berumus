// Installed, but not at work in Word: does Berumus.exe put it right?  A copy of this program called WINWORD.EXE is Word: it
// loads the add-in as Word does, unless it is switched off, listed as disabled, or a setting forbids it.
using System;
using System.Collections.Generic;
using System.Diagnostics;
using System.Drawing;
using System.IO;
using System.Runtime.InteropServices;
using System.Text;
using System.Threading;
using System.Windows.Forms;
using Microsoft.Win32;

[ComVisible(true)]
public class FakeAddIn
{
    object made;
    public bool Connect
    {
        get { return made != null; }
        set
        {
            if (!value || made != null) return;
            if (Activate.Forbidden) throw new COMException("forbidden");
            made = Activator.CreateInstance(Type.GetTypeFromProgID("Berumus.AddIn", true));
            Array none = new object[0];
            ((Berumus.IDTExtensibility2)made).OnConnection(FakeWord.Written(""), 0, null, ref none);
        }
    }
}
[ComVisible(true)]
public class FakeAddIns
{
    readonly FakeAddIn ours = new FakeAddIn();
    public void Update() { }
    public FakeAddIn Item(string name) { return ours; }
}
[ComVisible(true)]
public class FakeApplication { public FakeAddIns COMAddIns { get; } = new FakeAddIns(); }

static class Activate
{
    const string Office = @"Software\Microsoft\Office\16.0\Word\", Disabled = Office + @"Resiliency\DisabledItems", Added = @"Software\Microsoft\Office\Word\Addins\Berumus.AddIn";
    const string Id = "{7E1D1D0C-9E0B-4F6B-9A53-1B5B9D1E77A1}", Paths = @"Software\Microsoft\Windows\CurrentVersion\App Paths\winword.exe";
    static readonly string Programs = Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData), @"Programs\Berumus\Berumus.exe");

    static readonly string Check = Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData), @"Berumus\check.txt");

    public static bool Forbidden { get { return Equals(Get(Office + "Security", "RequireAddinSig"), 1); } }

    static object Get(string key, string name) { using (var k = Registry.CurrentUser.OpenSubKey(key)) return k == null ? null : k.GetValue(name); }
    static void Set(string key, string name, object value) { using (var k = Registry.CurrentUser.CreateSubKey(key)) k.SetValue(name, value); }

    // ------------------------------------------------------------ the stand-in for Word

    public static void Word(bool background)
    {
        // Word that is open already takes over, and the second one ends.
        if (!background) foreach (var p in Ours()) if (p.Id != Process.GetCurrentProcess().Id && p.MainWindowHandle != IntPtr.Zero) return;
        var word = new FakeApplication();
        bool listed = false;
        using (var k = Registry.CurrentUser.OpenSubKey(Disabled))
            if (k != null) foreach (var n in k.GetValueNames()) listed |= Encoding.Unicode.GetString((byte[])k.GetValue(n)).Contains("berumus.addin");
        if (!background && Equals(Get(Added, "LoadBehavior"), 3) && !listed && !Forbidden) word.COMAddIns.Item("").Connect = true;
        if (background) { Thread.Sleep(120000); return; }
        var id = new Guid(Id);
        int cookie;
        RegisterActiveObject(word, ref id, 0, out cookie);
        Application.Run(new Form { Text = "Document1 - Word", ClientSize = new Size(300, 200) });
    }

    // ------------------------------------------------------------ the tests

    public static void Run(Action<string, bool, string> check)
    {
        string folder = Path.Combine(Path.GetTempPath(), "berumus-word"), file = Path.Combine(folder, "WINWORD.EXE");
        Directory.CreateDirectory(folder);
        File.Copy(typeof(Activate).Assembly.Location, file, true);
        Set(Paths, "", file);
        Set(@"Software\Classes\Word.Application\CLSID", "", Id);
        try
        {
            var item = new List<byte>(new byte[12]);
            item.AddRange(Encoding.Unicode.GetBytes("c:\\users\\x\\programs\\berumus\\berumus.addin.dll\0berumus\0"));
            Action switchOff = () => { Set(Added, "LoadBehavior", 2); Set(Disabled, "3A5F1", item.ToArray()); Set(Disabled, "77B02", Encoding.Unicode.GetBytes("c:\\other.dll\0other\0")); };

            switchOff();
            check("switched off by Word: opened", Exit(Start(Programs, ""), null) == 0, "");
            check("  it runs", Runs(), "");
            check("  LoadBehavior", Equals(Get(Added, "LoadBehavior"), 3), "");
            check("  no longer disabled", Get(Disabled, "3A5F1") == null, "");
            check("  others left alone", Get(Disabled, "77B02") != null, "");
            End();

            switchOff();
            var open = Start(file, "");
            Thread.Sleep(4000);
            check("Word already open without it", !Runs(), "");
            check("  switched on there", Exit(Start(Programs, ""), null) == 0 && Equals(Get(@"Software\Berumus", "RunsIn"), open.Id) && Runs(), "in " + Get(@"Software\Berumus", "RunsIn") + ", not " + open.Id);
            End();

            var hidden = Start(file, "background");
            Thread.Sleep(1500);
            string asked = "";
            check("Word in the background: ended after a question", Exit(Start(Programs, "/ready 5"), t => { asked += t; return 6; }) == 0 && hidden.WaitForExit(5000), asked);
            check("  the question", asked.Contains("background") || asked.Contains("latar belakang"), asked);
            hidden = Start(file, "background");
            check("  silently: left alone", Exit(Start(Programs, "/ready 2"), null) == 0 && !hidden.HasExited, "");
            asked = "";
            check("  or on No", Exit(Start(Programs, "/ready 5"), t => { asked += t; return 7; }) == 0 && !hidden.HasExited, asked);
            End();

            switchOff();
            Exit(Start(Programs, "/install"), null);
            check("the installer repairs it too", Get(Disabled, "3A5F1") == null && Equals(Get(Added, "LoadBehavior"), 3), "");
            check("Start menu", File.Exists(Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.Programs), "Berumus.lnk")), "");

            // Folders as Windows makes them from people's names.  A program elsewhere must find the add-in there, as Word does.
            string home = Path.GetDirectoryName(Programs), script = Path.Combine(folder, "find.vbs");
            File.WriteAllText(script, "Set a = CreateObject(\"Berumus.AddIn\")\r\nIf Len(a.GetCustomUI(\"x\")) < 100 Then WScript.Quit 5");
            foreach (var name in new[] { "Nama Orang", "Nur'aini", "K\u00e9v\u00f6", "\u65e5\u672c", "a#b", "50%25x" })
            {
                string there = Path.Combine(folder, name);
                Directory.CreateDirectory(there);
                foreach (var f in Directory.GetFiles(home, "*.dll")) File.Copy(f, Path.Combine(there, Path.GetFileName(f)), true);
                foreach (var f in Directory.GetFiles(home, "Berumus.exe*")) File.Copy(f, Path.Combine(there, Path.GetFileName(f)), true);
                int installed = Exit(Start(Path.Combine(there, "Berumus.exe"), "/install"), null);
                check("in the folder " + name, (installed == 0 || installed == 3) && Exit(Start("cscript.exe", "//nologo //B \"" + script + "\""), null) == 0, "installer " + installed);
            }
            Set(@"Software\Classes\CLSID\{2EFF51DF-016D-4D8D-9DBB-C50FC0F417F8}\InprocServer32", "CodeBase", "file:///C:/no%20where/Berumus.AddIn.dll");
            check("a wrong registration is noticed", Exit(Start(Programs, "/check"), null) == 0 && File.ReadAllText(Check).Contains("from another folder: 0x80070002"), File.ReadAllText(Check));
            Exit(Start(Programs, "/install"), null);

            Set(Office + "Security", "RequireAddinSig", 1);
            asked = "";
            check("forbidden by a setting: not started", Exit(Start(Programs, ""), t => { asked += t; return 7; }) == 2 && !Runs(), "");
            check("  the reason is told", asked.Contains("Trust Center"), asked);
            check("  the setting is left", Forbidden, "");
            string report = File.ReadAllText(Check);
            check("  the report", report.Contains("obstacle: ") && report.Contains("from another folder: starts"), report);
            Console.WriteLine(report);
            End();
        }
        finally
        {
            End();
            Registry.CurrentUser.DeleteSubKeyTree(Paths, false);
            Registry.CurrentUser.DeleteSubKeyTree(@"Software\Classes\Word.Application", false);
            Registry.CurrentUser.DeleteSubKeyTree(Disabled, false);
            Registry.CurrentUser.DeleteSubKeyTree(Office + "Security", false);
        }
    }

    static Process Start(string file, string args) { return Process.Start(new ProcessStartInfo(file, args) { UseShellExecute = false }); }

    static IEnumerable<Process> Ours()
    {
        foreach (var p in Process.GetProcessesByName("WINWORD"))
        {
            string path = "";
            try { path = p.MainModule.FileName; } catch (Exception) { }
            if (path.IndexOf("berumus-word", StringComparison.OrdinalIgnoreCase) >= 0) yield return p;
        }
    }
    static bool Runs()
    {
        foreach (var p in Ours()) if (Equals(Get(@"Software\Berumus", "RunsIn"), p.Id)) return true;
        return false;
    }
    static void End() { foreach (var p in Ours()) try { p.Kill(); p.WaitForExit(5000); } catch (InvalidOperationException) { } }

    /// <summary>The exit code; answer gets the text of each question and gives the button to press (6 yes, 7 no).</summary>
    static int Exit(Process p, Func<string, int> answer)
    {
        for (int i = 0; i < 600; i++)
        {
            if (p.WaitForExit(200)) return p.ExitCode;
            IntPtr box = FindWindow("#32770", "Berumus");
            if (box == IntPtr.Zero) continue;
            Thread.Sleep(300);
            var text = new StringBuilder(2000);
            GetWindowText(GetDlgItem(box, 0xffff), text, text.Capacity);
            if (answer == null) { Console.WriteLine("FAILED unexpected question: " + text); p.Kill(); return -1; }
            PostMessage(box, 0x111, (IntPtr)answer(text.ToString()), GetDlgItem(box, 7));
            Thread.Sleep(500);
        }
        Console.WriteLine("FAILED no end");
        p.Kill();
        return -1;
    }

    [DllImport("oleaut32.dll")] static extern int RegisterActiveObject([MarshalAs(UnmanagedType.IUnknown)] object o, ref Guid id, int flags, out int cookie);
    [DllImport("user32.dll", CharSet = CharSet.Unicode)] static extern IntPtr FindWindow(string cls, string title);
    [DllImport("user32.dll")] static extern IntPtr GetDlgItem(IntPtr dialog, int id);
    [DllImport("user32.dll", CharSet = CharSet.Unicode)] static extern int GetWindowText(IntPtr w, StringBuilder text, int max);
    [DllImport("user32.dll")] static extern bool PostMessage(IntPtr w, int message, IntPtr a, IntPtr b);
}
