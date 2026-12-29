// Plays Word for the add-in.   AddInTest.exe document | com | pane OUT
//   document  what the add-in does with a document, without its window
//   com       is it registered as Word wants it, and does it answer over COM (after Berumus.exe /install)
//   pane      the ribbon and the task pane with the real pages; pictures go to OUT
using System;
using System.Collections.Generic;
using System.Drawing;
using System.IO;
using System.Linq;
using System.Reflection;
using System.Runtime.InteropServices;
using System.Threading.Tasks;
using System.Windows.Forms;
using System.Xml.Linq;
using Berumus;
using Microsoft.Web.WebView2.Core;
using Microsoft.Web.WebView2.WinForms;

public static class Program
{
    static int failed;
    static void Check(string what, bool ok, object seen = null)
    {
        Console.WriteLine((ok ? "ok      " : "FAILED  ") + what + (ok || seen == null ? "" : "  -> " + seen));
        if (!ok) failed++;
    }

    [STAThread]
    static int Main(string[] args)
    {
        // The installed add-in is tested, not a copy beside this program (run.cmd removes those).
        AppDomain.CurrentDomain.AssemblyResolve += (s, e) =>
        {
            string file = Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData), "Programs", "Berumus", new AssemblyName(e.Name).Name + ".dll");
            return File.Exists(file) ? Assembly.LoadFrom(file) : null;
        };
        if (System.Diagnostics.Process.GetCurrentProcess().ProcessName.Equals("WINWORD", StringComparison.OrdinalIgnoreCase)) { Activate.Word(args.Length > 0); return 0; }
        Console.OutputEncoding = new System.Text.UTF8Encoding(false);
        if (args[0] == "document") { Document(); Numbers(); Latex(); SecondPane(); Clicks(); }
        if (args[0] == "com") Com();
        if (args[0] == "activate") Activate.Run((what, good, more) => Check(what, good, more));
        if (args[0] == "pane") PaneAtWork(args[1]);
        Console.WriteLine(failed == 0 ? "all right" : failed + " failed");
        return failed == 0 ? 0 : 1;
    }

    // ------------------------------------------------------------ the document

    const string Head = "<pkg:package xmlns:pkg='http://schemas.microsoft.com/office/2006/xmlPackage'><pkg:part pkg:name='/word/document.xml' pkg:contentType='x'><pkg:xmlData><w:document xmlns:w='http://schemas.openxmlformats.org/wordprocessingml/2006/main' xmlns:m='http://schemas.openxmlformats.org/officeDocument/2006/math'><w:body>";
    const string Tail = "</w:body></w:document></pkg:xmlData></pkg:part></pkg:package>";
    const string Math = "<m:oMath><m:r><m:t>x</m:t></m:r></m:oMath>";
    static string Flat(string body) { return Head + body + Tail; }
    static Dictionary<string, object> Q(params object[] pairs)
    {
        var q = new Dictionary<string, object>();
        for (int i = 0; i < pairs.Length; i += 2) q[(string)pairs[i]] = pairs[i + 1];
        return q;
    }

    static void Document()
    {
        Action<string, string, int, int, string, int> inline = (name, text, from, to, expected, cursor) =>
        {
            var w = new FakeWord(text);
            w.Select(from, to);
            new WordDocument(w).Do("replace", Q("start", from, "end", to, "xml", Flat("<w:p>" + Math + "</w:p>")));
            Check("inline: " + name, w.Text == expected && w.Selection.Start == cursor && w.Selection.End == cursor, w.Text + " cursor " + w.Selection.Start);
            Check("  one undo, options as before", w.UndoRecord.Open == 0 && w.UndoRecord.Records == 1 && w.Options.SmartCutPaste && w.ScreenUpdating);
        };
        inline("in the middle", "ab\r", 1, 1, "a∎b¶", 2);
        inline("at the start", "ab\rcd\r", 3, 3, "ab¶∎cd¶", 4);
        inline("at the end", "ab\rcd\r", 2, 2, "ab∎¶cd¶", 3);
        inline("at the end of the document", "ab\r", 2, 2, "ab∎¶", 3);
        inline("in an empty document", "\r", 0, 0, "∎¶", 1);
        inline("instead of words", "a $x$ b\r", 2, 5, "a ∎ b¶", 3);

        // Word shows the end of a structure as \r too; that one is part of the equation.
        const string Half = "<m:oMath><m:f><m:num><m:r><m:t>1</m:t></m:r></m:num><m:den><m:r><m:t>2</m:t></m:r></m:den></m:f></m:oMath>";
        Action<string, string, int, string, string, string> half = (name, text, at, op, body, expected) =>
        {
            var w = new FakeWord(text);
            w.Select(at, at);
            string seen = "";
            try { new WordDocument(w).Do(op, Q("start", at, "end", at, "xml", Flat(body), "centred", false)); } catch (COMException e) { seen = e.Message + " "; }
            Check("a fraction " + name, seen == "" && w.Text == expected && w.Story.Count(i => i.Inner) == 1, seen + w.Text);
        };
        half("in an empty document", "\r", 0, "replace", "<w:p>" + Half + "</w:p>", "∎¶");
        half("in the middle", "ab\r", 1, "replace", "<w:p>" + Half + "</w:p>", "a∎b¶");
        half("at the end of a paragraph", "ab\rcd\r", 2, "replace", "<w:p>" + Half + "</w:p>", "ab∎¶cd¶");
        half("on its own line", "ab\rcd\r", 1, "block", "<w:p><m:oMathPara>" + Half + "</m:oMathPara></w:p>", "ab¶∎¶cd¶");
        // Should Word not let go of the paragraph mark either
        Func<string, int, bool, string> kept = (text, at, stubborn) =>
        {
            var w = new FakeWord(text) { KeepsMarks = true, KeepsText = stubborn };
            w.Select(at, at);
            try { new WordDocument(w).Do("replace", Q("start", at, "end", at, "xml", Flat("<w:p>" + Half + "</w:p>"))); } catch (COMException e) { return e.Message + " " + w.Text; }
            return w.Text;
        };
        Check("a mark that cannot be deleted is emptied", kept("ab\r", 1, false) == "a∎b¶", kept("ab\r", 1, false));
        Check("  or stays as an empty line", kept("\r", 0, true) == "∎¶¶", kept("\r", 0, true));
        Check("  but never splits a line", kept("ab\r", 1, true) == "Cannot edit Range. ab¶", kept("ab\r", 1, true));
        var h = new FakeWord("a\r");
        var whole = new WordDocument(h);
        whole.Do("replace", Q("start", 1, "end", 1, "xml", Flat("<w:p>" + Half + "</w:p>")));
        h.Select(1, 3);
        var chosen = (Dictionary<string, object>)whole.Do("selection", Q());
        Check("a selected fraction is whole", (int)chosen["start"] == 1 && (int)chosen["end"] == 3, chosen["end"]);
        whole.Do("replace", Q("start", 1, "end", 3, "xml", Flat("<w:p>" + Math + "</w:p>")));
        Check("and is replaced as a whole", h.Text == "a∎¶" && h.Story.Count == 3, h.Text);

        Action<string, string, int, string, string> block = (name, text, at, body, expected) =>
        {
            var w = new FakeWord(text);
            w.Select(at, at);
            new WordDocument(w).Do("block", Q("xml", Flat(body), "centred", true));
            Check("own line: " + name, w.Text == expected, w.Text);
        };
        string para = "<w:p><m:oMathPara>" + Math + "</m:oMathPara></w:p>", table = "<w:tbl/><w:p/>";
        block("below the words", "ab\rcd\r", 1, para, "ab¶∎¶cd¶");
        block("in an empty paragraph", "ab\r\rcd\r", 3, para, "ab¶∎¶cd¶");
        block("numbered, below the words", "ab\rcd\r", 1, table, "ab¶▦¶cd¶");
        block("numbered, at the end", "ab\r", 1, table, "ab¶▦¶");

        var d = new FakeWord("a\rb\r");
        var doc = new WordDocument(d);
        doc.Do("replace", Q("start", 1, "end", 1, "xml", Flat("<w:p>" + Math + "</w:p>")));
        doc.Do("replace", Q("start", 4, "end", 4, "xml", Flat("<w:p>" + Math + "</w:p>")));
        Check("two equations", d.Text == "a∎¶b∎¶", d.Text);
        d.Select(0, 0);
        doc.Do("step", Q("by", 1));
        Check("next equation", d.Selection.Start == 1 && d.Selection.End == 2, d.Selection.Start);
        doc.Do("step", Q("by", 1));
        Check("and the next", d.Selection.Start == 4, d.Selection.Start);
        string key = null;
        try { doc.Do("step", Q("by", 1)); } catch (WordDocument.Refused e) { key = e.Message; }
        Check("no more", key == "err.nomore", key);
        doc.Do("step", Q("by", -1));
        Check("back", d.Selection.Start == 1, d.Selection.Start);
        doc.Do("goto", Q("kind", "word", "nth", 1));
        Check("go to the second", d.Selection.Start == 4, d.Selection.Start);
        var s = (Dictionary<string, object>)doc.Do("selection", Q());
        Check("selected equation", (int)s["start"] == 4 && (int)s["end"] == 5 && ((string)s["xml"]).Contains("oMath"), s["xml"]);
        d.Select(3, 6);
        s = (Dictionary<string, object>)doc.Do("selection", Q());
        Check("a selected paragraph goes without its mark", (int)s["end"] == 5, s["end"]);
        d.Select(3, 3);
        Check("what stands above", ((string)doc.Do("above", Q())).Contains("oMath"));
        var file = Convert.FromBase64String((string)doc.Do("document", Q()));
        using (var zip = new System.IO.Compression.ZipArchive(new MemoryStream(file)))
        {
            Check("the document as a file", zip.GetEntry("word/document.xml") != null && zip.GetEntry("_rels/.rels") != null && zip.GetEntry("[Content_Types].xml") != null);
            using (var r = zip.GetEntry("word/document.xml").Open()) Check("with its equations", XDocument.Load(r).Descendants(FakeWord.M + "oMath").Count(m => m.GetPrefixOfNamespace(m.Name.Namespace) == "m") == 2);
        }
        doc.Do("open", Q("data", Convert.ToBase64String(file)));
        Check("opened as a new document", d.Documents.Added != null && d.Documents.Added.SequenceEqual(file));
    }

    static void Numbers()
    {
        var w = FakeWord.Written("#Satu\rx ({SEQ Equation \\* ARABIC|9})\r##Sub\ry ({SEQ Equation|9})\r#Dua\rz ({SEQ Equation|9}) lihat ({REF Eq_b \\h|9}) dan {REF Eq_b|9}\r");
        var doc = new WordDocument(w);
        int nth = 0;
        foreach (FakeField f in w.ActiveDocument.Fields)
            if (f.Code.Text.StartsWith("SEQ") && nth++ > 0) w.Marks.Add(new FakeBookmark { Word = w, Name = nth == 2 ? "Eq_b" : "Eq_c", Start = f.Code.Start - 1, End = f.Result.End + 1 });
        Func<string> events = () => string.Join(" ", ((System.Collections.IEnumerable)doc.Do("numbers", Q())).Cast<Dictionary<string, object>>().Select(e =>
            e.ContainsKey("heading") ? "h" + e["heading"] + e["text"] : e.ContainsKey("name") ? (string)e["name"] : "n" + e["prefix"] + e["brackets"]));
        Check("what counts, in order", events() == "h1Satu n() h2Sub n() h1Dua n()", events());
        Action<string, string[]> renumber = (brackets, wanted) => doc.Do("renumber", Q("brackets", brackets, "numbers", new System.Collections.ArrayList(wanted.Select((p, i) =>
            (object)Q("prefix", p.TrimStart('!'), "code", "SEQ Equation \\* ARABIC" + (p[0] == '!' ? " \\r 1" : ""), "bookmark", "Eq_new" + i)).ToArray())));
        Action<string, string, string> see = (name, text, seen) =>
        {
            Check("numbers " + name, w.Shown == text, w.Shown);
            Check("  read again", events() == seen, events());
            Check("  bookmarks around them", w.Marks.Count(m => m.Name.StartsWith("Eq_")) == 3 && w.Marks.Where(m => m.Name.StartsWith("Eq_")).All(m => m.Range.Text.EndsWith("\x15")), string.Join(" / ", w.Marks.Select(m => m.Name + " " + m.Range.Text)));
        };
        renumber("()", new[] { "1.", "1.", "!2." });
        see("by chapter", "Satu¶x (1.1)¶Sub¶y (1.2)¶Dua¶z (2.1) lihat (1.2) dan 1.2¶", "h1Satu n1.() h2Sub n1.() h1Dua n2.()");
        Check("  one undo", w.UndoRecord.Open == 0 && w.UndoRecord.Records == 1);
        renumber("[]", new[] { "1.0.", "!1.1.", "!2.0." });
        see("by section, other brackets", "Satu¶x [1.0.1]¶Sub¶y [1.1.1]¶Dua¶z [2.0.1] lihat [1.1.1] dan 1.1.1¶", "h1Satu n1.0.[] h2Sub n1.1.[] h1Dua n2.0.[]");
        renumber("", new[] { "1-", "1-", "!2-" });
        see("without brackets", "Satu¶x 1-1¶Sub¶y 1-2¶Dua¶z 2-1 lihat 1-2 dan 1-2¶", "h1Satu n1- h2Sub n1- h1Dua n2-");
        renumber("()", new[] { "!", "!", "!" });
        Check("a changed text is noticed", Key(() => renumber("()", new[] { "1." })) == "err.changed");
        int at = w.Text.IndexOf("Dua");
        w.Select(at, at);
        doc.Do("point", Q("name", "EqSet_4_x_a"));
        doc.Do("point", Q("name", "EqSet_5_2_b"));
        Check("one point in a paragraph", w.Marks.Count(m => m.Name.StartsWith("EqSet_")) == 1 && events().Contains("h1Dua EqSet_5_2_b"), events());
        doc.Do("gopoint", Q("name", "EqSet_5_2_b"));
        doc.Do("unpoint", Q("name", "EqSet_5_2_b"));
        Check("point taken away", !events().Contains("EqSet"), events());

        // a bookmark that the user put around a sentence
        w = FakeWord.Written("#Satu\rkalimat penting (2.{SEQ Equation \\* ARABIC|1}) lain\r");
        doc = new WordDocument(w);
        w.Marks.Add(new FakeBookmark { Word = w, Name = "Eq_energi", Start = w.Text.IndexOf("kalimat"), End = w.Text.IndexOf(')') + 1 });
        renumber("[]", new[] { "3." });
        Check("a sentence in a bookmark stays", w.Shown == "Satu\u00B6kalimat penting [3.1] lain\u00B6" && w.Marks.Any(m => m.Name == "Eq_energi") && w.Marks.Any(m => m.Name == "Eq_new0"), w.Shown + " " + string.Join(" ", w.Marks.Select(m => m.Name)));

        w = FakeWord.Written("#Satu\rkalimat energi ({STYLEREF 1 \\s|1}.{SEQ Equation \\* ARABIC \\s 1|1}) lain ({REF Eq_energi \\p|above})\r");
        doc = new WordDocument(w);
        w.Marks.Add(new FakeBookmark { Word = w, Name = "Eq_energi", Start = w.Text.IndexOf("kalimat"), End = w.Text.IndexOf(" lain") });
        renumber("[]", new[] { "1." });
        Check("  also with the number of Word's own caption", w.Shown == "Satu\u00B6kalimat energi [1.1] lain (above)\u00B6" && w.Marks.Any(m => m.Name == "Eq_energi"), w.Shown);

        // as versions up to 1.5.1 made them
        w = FakeWord.Written("#Satu\rx ({STYLEREF 1 \\s|1}.{SEQ Equation \\* ARABIC \\s 1|1})\r");
        doc = new WordDocument(w);
        w.Marks.Add(new FakeBookmark { Word = w, Name = "Eq_a", Start = w.Text.IndexOf('(') + 1, End = w.Text.IndexOf(')') });
        Check("older chapter numbers", events() == "h1Satu n1.()", events());
        renumber("()", new[] { "1." });
        Check("  become text", w.Shown == "Satu¶x (1.1)¶" && !w.Text.Contains("STYLEREF"), w.Text);
        // as LibreOffice writes them
        w = FakeWord.Written("#Satu\rx (2.3.{SEQ Equation|1})\r");
        doc = new WordDocument(w);
        Check("numbers without a bookmark", events() == "h1Satu n2.3.()", events());
        renumber("()", new[] { "!" });
        Check("  become continuous", w.Shown == "Satu¶x (1)¶" && w.Marks.Count == 1, w.Shown);
    }
    static void Latex()
    {
        string xml = Flat("<w:p>" + Math + "</w:p>");
        Func<WordDocument, bool, List<Dictionary<string, object>>> texts = (doc, all) =>
            ((List<object>)((Dictionary<string, object>)doc.Do("texts", Q("all", all)))["items"]).Cast<Dictionary<string, object>>().ToList();
        // what the pane does: every $...$ of the paragraphs it was given
        Action<WordDocument, bool> restore = (doc, all) =>
        {
            var items = new System.Collections.ArrayList();
            foreach (var p in texts(doc, all))
                foreach (System.Text.RegularExpressions.Match m in System.Text.RegularExpressions.Regex.Matches((string)p["text"], @"\$[^$]+\$"))
                    items.Add(Q("start", p["start"], "end", p["end"], "from", m.Index, "to", m.Index + m.Length, "text", m.Value, "xml", xml));
            doc.Do("swap", Q("items", items));
        };
        var w = new FakeWord("a $x$ b $y$ c\rtanpa\r$z$\rakhir $w$\r");
        w.Select(1, 1);
        restore(new WordDocument(w), true);
        Check("LaTeX: all in the text", w.Text == "a ∎ b ∎ c¶tanpa¶∎¶akhir ∎¶", w.Text);
        Check("  one undo", w.UndoRecord.Open == 0 && w.UndoRecord.Records == 1);
        w = new FakeWord("a $x$ b $y$ c\r$z$\r");
        w.Select(7, 15);
        restore(new WordDocument(w), true);
        Check("LaTeX: only in the selection", w.Text == "a $x$ b ∎ c¶$z$¶", w.Text);
        w = new FakeWord("satu $x$\rdua $y$\r");
        w.Select(14, 14);
        var d = new WordDocument(w);
        var found = (Dictionary<string, object>)d.Do("texts", Q("all", false));
        Check("LaTeX: the paragraph of the cursor", texts(d, false).Count == 1 && (string)texts(d, false)[0]["text"] == "dua $y$" && (int)found["cursor"] == 5, found["cursor"]);
        w = FakeWord.Written("lihat {REF Eq_a|2} dan $x$ lalu {REF Eq_a|2} $y$\r");
        w.HideCodes = true;
        restore(new WordDocument(w), true);
        Check("LaTeX: beside fields", w.Shown == "lihat 2 dan ∎ lalu 2 ∎¶", w.Shown);
        // an insert that Word refuses: all or nothing, and the reason is passed on
        w = new FakeWord("a $x$ b $y$ c\r") { RefuseFrom = 1 };
        string reason = null;
        try { restore(new WordDocument(w), true); } catch (InvalidOperationException e) { reason = e.Message; }
        Check("a refused insert takes the others back", reason == "refused" && w.Text == "a $x$ b $y$ c\u00B6" && w.UndoRecord.Undone == 1 && w.UndoRecord.Open == 0, w.Text);
        w = new FakeWord("a $x$\r");
        d = new WordDocument(w);
        Check("LaTeX: a changed text is noticed", Key(() => d.Do("swap", Q("items", new System.Collections.ArrayList { Q("start", 0, "end", 6, "from", 2, "to", 5, "text", "$q$", "xml", xml) }))) == "err.changed" && w.Text == "a $x$¶", w.Text);
    }
    static string Key(Action a)
    {
        try { a(); } catch (WordDocument.Refused e) { return e.Message; }
        return null;
    }

    // ------------------------------------------------------------ COM

    [DllImport("ole32.dll")] static extern int CoCreateInstance(ref Guid cls, IntPtr outer, int context, ref Guid iid, out IntPtr made);
    [DllImport("ole32.dll", CharSet = CharSet.Unicode)] static extern int CLSIDFromProgID(string name, out Guid id);
    [UnmanagedFunctionPointer(CallingConvention.StdCall)] delegate int GetCustomUI(IntPtr self, [MarshalAs(UnmanagedType.BStr)] string id, [MarshalAs(UnmanagedType.BStr)] out string xml);
    [UnmanagedFunctionPointer(CallingConvention.StdCall)] delegate int GetIDsOfNames(IntPtr self, ref Guid zero, [MarshalAs(UnmanagedType.LPArray, ArraySubType = UnmanagedType.LPWStr)] string[] names, int count, int locale, [MarshalAs(UnmanagedType.LPArray)] int[] ids);

    static T Slot<T>(IntPtr face, int n) { return Marshal.GetDelegateForFunctionPointer<T>(Marshal.ReadIntPtr(Marshal.ReadIntPtr(face), n * IntPtr.Size)); }

    static void Com()
    {
        Console.WriteLine(IntPtr.Size * 8 + "-bit, " + Environment.Version);
        Guid id, unknown = new Guid("00000000-0000-0000-C000-000000000046"), dispatch = new Guid("00020400-0000-0000-C000-000000000046");
        Check("name known", CLSIDFromProgID("Berumus.AddIn", out id) == 0);
        IntPtr made;
        int result = CoCreateInstance(ref id, IntPtr.Zero, 1, ref unknown, out made);
        Check("can be started", result == 0, result.ToString("X"));
        if (result != 0) return;
        foreach (var type in new[] { typeof(IDTExtensibility2), typeof(IRibbonExtensibility), typeof(ICustomTaskPaneConsumer) })
        {
            Guid iid = type.GUID;
            IntPtr face;
            Check(type.Name, Marshal.QueryInterface(made, ref iid, out face) == 0);
            if (type == typeof(IRibbonExtensibility))
            {
                string xml;
                int answer = Slot<GetCustomUI>(face, 7)(face, "Microsoft.Word.Document", out xml); // 3 of IUnknown, 4 of IDispatch
                Check("ribbon", answer == 0 && xml.Contains("BerumusTab"), answer.ToString("X") + xml);
                IntPtr named;
                Marshal.QueryInterface(made, ref dispatch, out named);
                foreach (var name in XDocument.Parse(xml).Descendants().Attributes().Where(a => a.Name.LocalName.StartsWith("get") || a.Name.LocalName.StartsWith("on")).Select(a => a.Value).Distinct())
                {
                    var zero = Guid.Empty;
                    var ids = new int[1];
                    Check("  Word finds " + name, Slot<GetIDsOfNames>(named, 5)(named, ref zero, new[] { name }, 1, 0, ids) == 0);
                }
            }
        }
        Check("task pane control", CLSIDFromProgID("Berumus.Pane", out id) == 0 && CoCreateInstance(ref id, IntPtr.Zero, 1, ref unknown, out made) == 0);
        using (var k = Microsoft.Win32.Registry.CurrentUser.OpenSubKey(@"Software\Microsoft\Office\Word\Addins\Berumus.AddIn"))
            Check("Word loads it at the start", k != null && (int)k.GetValue("LoadBehavior") == 3);
    }

    // ------------------------------------------------------------ the pane

    public class Control { public string Id; }
    public class CustomPane { public object ContentControl; public int Width { get; set; } public bool Visible { get; set; } }
    public class Factory
    {
        public Form Window;
        public CustomPane CreateCTP(string name, string title, object window)
        {
            var pane = (UserControl)Activator.CreateInstance(Type.GetTypeFromProgID(name, true));
            Window = new Form { Text = title, ClientSize = new Size(420, 860), StartPosition = FormStartPosition.Manual };
            Window.Controls.Add(pane);
            Window.Show();
            return new CustomPane { ContentControl = pane };
        }
    }

    static void PaneAtWork(string folder)
    {
        Directory.CreateDirectory(folder);
        AppDomain.CurrentDomain.UnhandledException += (s, e) => Console.WriteLine("FAILED  " + e.ExceptionObject);
        SynchronizationContext_();
        var job = Work(folder);
        while (!job.IsCompleted) { Application.DoEvents(); System.Threading.Thread.Sleep(5); }
        if (job.IsFaulted) Check("the pane", false, job.Exception);
    }
    static void SynchronizationContext_() { System.Threading.SynchronizationContext.SetSynchronizationContext(new WindowsFormsSynchronizationContext()); }

    // ------------------------------------------------------------ keys

    [DllImport("user32.dll", CharSet = CharSet.Unicode, SetLastError = true)] static extern ushort RegisterClassW(ref WindowClass c);
    [DllImport("user32.dll", CharSet = CharSet.Unicode, SetLastError = true)] static extern IntPtr CreateWindowExW(int ex, string type, string name, int style, int x, int y, int w, int h, IntPtr parent, IntPtr menu, IntPtr module, IntPtr more);
    [DllImport("kernel32.dll", CharSet = CharSet.Unicode)] static extern IntPtr GetModuleHandleW(string name);
    [DllImport("kernel32.dll", CharSet = CharSet.Ansi)] static extern IntPtr GetProcAddress(IntPtr module, string name);
    [DllImport("user32.dll")] static extern IntPtr SetFocus(IntPtr window);
    [DllImport("user32.dll")] static extern bool SetForegroundWindow(IntPtr window);
    [DllImport("user32.dll")] static extern IntPtr GetForegroundWindow();
    [DllImport("user32.dll")] static extern bool DestroyWindow(IntPtr window);
    [DllImport("user32.dll")] static extern bool GetKeyboardState(byte[] keys);
    [DllImport("user32.dll")] static extern bool SetKeyboardState(byte[] keys);
    [DllImport("user32.dll")] static extern void keybd_event(byte key, byte scan, int flags, IntPtr more);
    [StructLayout(LayoutKind.Sequential, CharSet = CharSet.Unicode)]
    struct WindowClass { public int Style; public IntPtr Proc; public int ClassMore, WindowMore; public IntPtr Module, Icon, Cursor, Brush; public string Menu, Name; }

    /// <summary>The keys of the buttons, in a window with the name that Word gives to the text of a document.</summary>
    static async Task Keys(FakeWord word, object addIn, Func<string, Task<string>> js, WebView2 view)
    {
        var c = new WindowClass { Module = GetModuleHandleW(null), Name = "_WwG", Proc = GetProcAddress(GetModuleHandleW("user32.dll"), "DefWindowProcW") };
        RegisterClassW(ref c);
        var form = new Form { Text = "keys", ClientSize = new Size(300, 100) };
        var box = new TextBox { Dock = DockStyle.Bottom };
        form.Controls.Add(box);
        form.Show();
        IntPtr text = CreateWindowExW(0, "_WwG", "", 0x50000000, 0, 0, 200, 50, form.Handle, IntPtr.Zero, c.Module, IntPtr.Zero);
        Check("a window like Word's text", text != IntPtr.Zero, Marshal.GetLastWin32Error());
        object keys = addIn.GetType().GetField("keys", BindingFlags.NonPublic | BindingFlags.Instance).GetValue(addIn);
        Check("the add-in listens to keys", keys != null && (IntPtr)keys.GetType().GetField("hook", BindingFlags.NonPublic | BindingFlags.Instance).GetValue(keys) != IntPtr.Zero);
        var onKey = keys.GetType().GetMethod("OnKey", BindingFlags.NonPublic | BindingFlags.Instance);
        Func<Task<string>> shown = async () => { await Task.Delay(400); return (await js("document.querySelector('[role=tab][aria-selected=true]').id")).Trim('"'); };
        // What the add-in makes of a key, with these keys held down.
        Func<char, int[], long, bool> press = (letter, held, how) =>
        {
            byte[] before = new byte[256], now = new byte[256];
            GetKeyboardState(before);
            foreach (int k in held) now[k] = 0x80;
            SetKeyboardState(now);
            try { return (IntPtr)onKey.Invoke(keys, new object[] { 0, new IntPtr(letter), new IntPtr(how) }) == new IntPtr(1); }
            finally { SetKeyboardState(before); }
        };
        int[] all = { 0x11, 0xA2, 0x12, 0xA4, 0x10, 0xA0 };
        SetFocus(text);
        Check("Ctrl+Alt+Shift+O is taken from Word", press('O', all, 1));
        Check("  and opens the settings", await shown() == "tab-settings", await shown());
        SetFocus(text);
        Check("Ctrl+Alt+Shift+C", press('C', all, 1) && await shown() == "tab-convert", await shown());
        SetFocus(text);
        Check("Ctrl+Alt+Shift+M", press('M', all, 1) && await shown() == "tab-number", await shown());
        SetFocus(text);
        Check("letting the key go does nothing", !press('O', all, 0xC0000001) && await shown() == "tab-number");
        SetFocus(text);
        Check("S stays Word's", !press('S', all, 1));
        Check("without Shift it is Word's", !press('O', new[] { 0x11, 0xA2, 0x12, 0xA4 }, 1));
        Check("AltGr writes letters", !press('O', new[] { 0x11, 0xA2, 0x12, 0xA5, 0x10, 0xA0 }, 1));
        word.UsedKeys.Add(1792 + 'O');
        Check("keys that somebody else uses in Word stay theirs", !press('O', all, 1));
        word.UsedKeys.Clear();
        SetFocus(box.Handle);
        Check("not in a dialog box", !press('O', all, 1));
        // And with real keys, where this computer lets a program have the keyboard.
        SetForegroundWindow(form.Handle);
        SetFocus(text);
        await Task.Delay(300);
        if (GetForegroundWindow() == form.Handle)
        {
            foreach (byte k in new byte[] { 0x11, 0x12, 0x10, (byte)'O' }) keybd_event(k, 0, 0, IntPtr.Zero);
            foreach (byte k in new byte[] { (byte)'O', 0x10, 0x12, 0x11 }) keybd_event(k, 0, 2, IntPtr.Zero);
            Check("real keys", await shown() == "tab-settings", await shown());
        }
        else Console.WriteLine("        real keys: not possible here");
        // In the pane the page itself hears them.
        await js("document.dispatchEvent(Object.defineProperty(new KeyboardEvent('keydown',{ctrlKey:true,altKey:true,shiftKey:true,bubbles:true}),'keyCode',{value:67}))");
        Check("keys in the pane", await shown() == "tab-convert", await shown());
        DestroyWindow(text);
        form.Close();
    }

    /// <summary>Double clicks, with and without a program for the equation.</summary>
    static void Clicks()
    {
        bool windows = Environment.OSVersion.Platform == PlatformID.Win32NT;
        var word = new FakeWord("a b\r");
        new WordDocument(word).Do("replace", Q("start", 2, "end", 2, "xml", Flat("<w:p><w:r><w:object><o:OLEObject xmlns:o='urn:schemas-microsoft-com:office:office' Type='Embed' ProgID='Equation.BerumusTest'/></w:object></w:r></w:p>")));
        int at = word.Story.FindIndex(i => i.Xml != null), opened = 0;
        Func<int> count = () => { for (int i = 0; i < 20; i++) { Application.DoEvents(); System.Threading.Thread.Sleep(5); } int n = opened; opened = 0; return n; };
        const string Kind = "Equation.BerumusTest", Id = "{5B0B6F0E-61B5-4C8E-9C0B-7A2B1D0C4E11}";
        var root = windows ? Microsoft.Win32.Registry.CurrentUser.CreateSubKey(@"Software\Classes") : Microsoft.Win32.Registry.ClassesRoot;
        string program = typeof(FakeWord).Assembly.Location;
        var clicks = new DoubleClick(word, () => opened++);
        try
        {
            FakeOle.Kind = Kind;
            word.Select(at, at + 1);
            Check("double click opens Berumus without MathType", word.DoubleClicked() && count() == 1);
            FakeOle.Refuses = "no program";
            Check("  also when Word does not name the kind", word.DoubleClicked() && count() == 1);
            FakeOle.Refuses = null;
            word.Select(0, 1);
            Check("  on a word it is Word's", !word.DoubleClicked() && count() == 0);
            word.Select(at, at + 1);
            FakeOle.Kind = "Excel.Sheet.12";
            Check("  on another object too", !word.DoubleClicked() && count() == 0);
            FakeOle.Kind = Kind;
            using (var k = root.CreateSubKey(Kind + @"\CLSID")) k.SetValue(null, Id);
            using (var k = root.CreateSubKey(@"CLSID\" + Id + @"\LocalServer32")) k.SetValue(null, program + ".gone.exe /x");
            Check("  an entry without its program does not count", word.DoubleClicked() && count() == 1);
            foreach (string command in new[] { program, "\"" + program + "\" -Embedding", program + " -Embedding" })
            {
                using (var k = root.CreateSubKey(@"CLSID\" + Id + @"\LocalServer32")) k.SetValue(null, command);
                Check("  with its program it is Word's", !word.DoubleClicked() && count() == 0, command);
            }
            if (windows)
            {
                root.DeleteSubKeyTree(Kind);
                var c = new WindowClass { Module = GetModuleHandleW(null), Name = "_WwG", Proc = GetProcAddress(GetModuleHandleW("user32.dll"), "DefWindowProcW") };
                RegisterClassW(ref c);
                IntPtr text = CreateWindowExW(0, "_WwG", "", 0, 0, 0, 200, 50, IntPtr.Zero, IntPtr.Zero, c.Module, IntPtr.Zero), more = Marshal.AllocHGlobal(64);
                for (int i = 0; i < 64; i++) Marshal.WriteByte(more, i, 0);
                Marshal.WriteIntPtr(more, 8, text);
                var onMouse = typeof(DoubleClick).GetMethod("OnMouse", BindingFlags.NonPublic | BindingFlags.Instance);
                Func<int, bool> mouse = what => (IntPtr)onMouse.Invoke(clicks, new object[] { 0, new IntPtr(what), more }) == new IntPtr(1);
                Check("the add-in listens to the mouse", (IntPtr)typeof(DoubleClick).GetField("hook", BindingFlags.NonPublic | BindingFlags.Instance).GetValue(clicks) != IntPtr.Zero);
                Check("  a double click", text != IntPtr.Zero && mouse(0x203) && count() == 1);
                Check("  a single click is Word's", !mouse(0x201) && count() == 0);
                Marshal.WriteIntPtr(more, 8, IntPtr.Zero);
                Check("  and so is one outside the text", !mouse(0x203) && count() == 0);
                DestroyWindow(text);
                Marshal.FreeHGlobal(more);
            }
        }
        finally
        {
            FakeOle.Kind = "Equation.DSMT4";
            FakeOle.Refuses = null;
            root.DeleteSubKeyTree(Kind, false);
            root.DeleteSubKeyTree(@"CLSID\" + Id, false);
            clicks.Dispose();
        }
        Check("  the add-in lets go at the end", word.Listener == null);
    }

    static bool IsReady(object pane) { return (bool)pane.GetType().GetField("ready", BindingFlags.NonPublic | BindingFlags.Instance).GetValue(pane); }

    /// <summary>What WebView2 says to the second pane of a process, without needing a browser.</summary>
    static void SecondPane()
    {
        var loaded = typeof(Microsoft.Web.WebView2.Core.CoreWebView2Environment).GetField("webView2LoaderLoaded", BindingFlags.NonPublic | BindingFlags.Static);
        var find = typeof(Berumus.Pane).GetMethod("FindLoader", BindingFlags.NonPublic | BindingFlags.Static);
        object before = loaded.GetValue(null);
        string wrong = null;
        try
        {
            find.Invoke(null, null);
            loaded.SetValue(null, true); // as after the first pane
            find.Invoke(null, null);
        }
        catch (TargetInvocationException e) { wrong = e.InnerException.Message; }
        finally { loaded.SetValue(null, before); }
        Check("a second pane in the same Word", wrong == null, wrong);
    }

    static async Task Work(string folder)
    {
        var word = new FakeWord("Nilai  dan $\\frac{1}{2}$ selesai.\rBaris kedua.\r");
        word.Select(6, 6);
        var factory = new Factory();
        dynamic addIn = Activator.CreateInstance(Type.GetTypeFromProgID("Berumus.AddIn", true));
        Array none = new object[0];
        ((IDTExtensibility2)addIn).OnConnection(word, 0, null, ref none);
        ((ICustomTaskPaneConsumer)addIn).CTPFactoryAvailable(factory);
        foreach (var id in new[] { "new", "load", "toggle", "fromlatex", "number", "numbering", "renew", "previous", "following", "convert", "settings", "about" })
        {
            var c = new Control { Id = id };
            Check("button " + id, addIn.GetLabel(c) != id && addIn.GetTip(c).Contains("\nCtrl+Alt+Shift+") && addIn.GetImage(c) != null);
        }
        addIn.OnButton(new Control { Id = "new" });
        var pane = factory.Window.Controls[0];
        WebView2 view = null;
        for (int i = 0; i < 600; i++)
        {
            await Task.Delay(100);
            view = pane.Controls.OfType<WebView2>().FirstOrDefault();
            if (IsReady(pane)) break;
        }
        Check("the editor opens", view != null && view.CoreWebView2 != null, pane.Controls.Count > 0 ? pane.Controls[0].Text : "empty");
        if (view == null || view.CoreWebView2 == null) return;
        Func<string, Task<string>> js = async code => await view.CoreWebView2.ExecuteScriptAsync(code);
        Func<Task<string>> status = async () =>
        {
            for (int i = 0; i < 200; i++)
            {
                string t = await js("document.querySelector('button:disabled:not(.number)') ? '' : document.getElementById('status').innerText");
                if (t != "\"\"") return t;
                await Task.Delay(50);
            }
            return "no answer";
        };
        Func<string, Task> picture = async name =>
        {
            using (var f = File.Create(Path.Combine(folder, name + ".png"))) await view.CoreWebView2.CapturePreviewAsync(CoreWebView2CapturePreviewImageFormat.Png, f);
        };
        Check("it knows that it is in Word", await js("document.body.className") == "\"word\"", await js("document.body.className"));
        Check("the core runs", await js("typeof WebAssembly") == "\"object\"");
        for (int i = 0; i < 100 && await js("!!document.querySelector('math-field')") != "true"; i++) await Task.Delay(100);
        Check("typing in the formula itself", await js("!!document.querySelector('math-field')") == "true");
        Func<string, Task> type = async latex => await js("(function(){var l=document.getElementById('latex');l.value=" + "'" + latex.Replace("\\", "\\\\") + "'" + ";l.dispatchEvent(new Event('input'));}())");

        await type("\\sqrt{x^2+1}");
        await Task.Delay(500);
        await picture("editor");
        Check("equation objects unless chosen otherwise", await js("document.getElementById('f-mathtype').checked") == "true");
        await js("document.getElementById('f-word').click()");
        await js("document.getElementById('status').innerText='';document.getElementById('insert').click()");
        string said = await status();
        Check("insert a Word equation", word.Text.StartsWith("Nilai ∎ dan"), said + word.Text);
        await js("document.getElementById('f-mathtype').click()");
        await js("document.getElementById('status').innerText='';document.getElementById('insert').click()");
        said = await status();
        Check("insert a MathType object", word.Text.StartsWith("Nilai ∎∎ dan"), said + word.Text);
        int second = word.Story.FindLastIndex(i => i.Xml != null);
        word.Select(second, second + 1);
        await type("");
        addIn.OnButton(new Control { Id = "load" });
        await Task.Delay(300);
        said = await status();
        Check("edit the MathType object", (await js("document.getElementById('latex').value")).Contains("sqrt"), said + await js("document.getElementById('latex').value"));
        await picture("edit");
        await type("");
        await js("document.getElementById('status').innerText=''");
        Check("a double click is taken", word.DoubleClicked());
        await Task.Delay(300);
        said = await status();
        Check("  and opens the equation", (await js("document.getElementById('latex').value")).Contains("sqrt"), said);
        int from = word.Story.FindIndex(i => i.C == '$'), to = word.Story.FindLastIndex(i => i.C == '$') + 1;
        word.Select(from, to);
        addIn.OnButton(new Control { Id = "toggle" });
        await Task.Delay(500);
        said = await status();
        Check("LaTeX to equation", word.Text.StartsWith("Nilai ∎∎ dan ∎ selesai.¶"), said + word.Text);
        addIn.OnButton(new Control { Id = "number" });
        await Task.Delay(1500);
        Check("list of equations", await js("document.querySelectorAll('.entry').length") == "3", await js("document.getElementById('numbers').innerText") + await status());
        await picture("numbers");
        addIn.OnButton(new Control { Id = "convert" });
        await Task.Delay(300);
        await js("document.getElementById('c-tolatex').click()");
        for (int i = 0; i < 100 && word.Documents.Added == null; i++) await Task.Delay(100);
        Check("convert the document", word.Documents.Added != null, await status());
        await picture("convert");
        await js("(function(){var l=document.getElementById('language');l.value='id';l.onchange();}())");
        await Task.Delay(300);
        Check("the tab follows the language", addIn.GetLabel(new Control { Id = "new" }) == "Persamaan baru", addIn.GetLabel(new Control { Id = "new" }));
        await js("(function(){var l=document.getElementById('language');l.value='en';l.onchange();}())");
        addIn.OnButton(new Control { Id = "settings" });
        await Task.Delay(300);
        await picture("settings");
        addIn.OnButton(new Control { Id = "about" });
        await Task.Delay(500);
        await picture("about");
        await Keys(word, addIn, js, view);

        // A second document: Word gives it a window of its own, in the same process, and that window gets its own pane.
        word.ActiveWindow.Hwnd = 5678;
        addIn.OnButton(new Control { Id = "convert" });
        var other = factory.Window.Controls[0];
        Check("another pane for another window", other != pane);
        for (int i = 0; i < 300 && !IsReady(other) && other.Controls.OfType<WebView2>().Any(); i++) await Task.Delay(100);
        Check("the pane of the second window opens", IsReady(other), other.Controls.Count > 0 ? other.Controls[0].Text : "empty");
        word.ActiveWindow.Hwnd = 1234;
        addIn.OnButton(new Control { Id = "settings" });
        await Task.Delay(300);
        Check("the first pane still works", await js("document.querySelector('[role=tab][aria-selected=true]').id") == "\"tab-settings\"");
        ((IDTExtensibility2)addIn).OnDisconnection(0, ref none);
    }
}
