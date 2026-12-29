// As much of Word's object model as the add-in uses, on a list of characters.  An equation is one character with its
// markup; one that ends in a structure, such as a fraction, has a \r of its own there, as in Word, which is no paragraph
// mark and cannot be deleted alone.  Like Word, InsertXML ends what it inserts with a paragraph mark.
using System;
using System.Collections;
using System.Collections.Generic;
using System.Linq;
using System.Runtime.InteropServices;
using System.Runtime.InteropServices.ComTypes;
using System.Xml.Linq;

[ComVisible(true)]
public class FakeKey { public int KeyCategory; }
public class Item { public char C; public XElement Xml; public bool Table, Inner; public int Heading; public bool Ends { get { return C == '\r' && !Inner; } } }
[ComVisible(true)]
public class FakeBookmark
{
    public FakeWord Word; public string Name; public int Start, End;
    public FakeRange Range { get { return new FakeRange(Word, Start, End); } }
    public void Delete() { Word.Marks.Remove(this); }
}
[ComVisible(true)]
public class FakeBookmarks : IEnumerable
{
    public FakeWord Word; public int From, To;
    public FakeBookmark this[object name] { get { return Word.Marks.First(m => m.Name == (string)name); } }
    public void Add(string name, FakeRange range)
    {
        Word.Marks.RemoveAll(m => m.Name == name);
        Word.Marks.Add(new FakeBookmark { Word = Word, Name = name, Start = range.Start, End = range.End });
    }
    public IEnumerator GetEnumerator() { return Word.Marks.Where(m => m.Start >= From && m.End <= To).ToList().GetEnumerator(); }
}

[ComVisible(true)]
public class FakeWord : IConnectionPointContainer, IConnectionPoint
{
    // Word's events: one listener.
    public object Listener;
    public void EnumConnectionPoints(out IEnumConnectionPoints all) { all = null; }
    public void FindConnectionPoint(ref Guid id, out IConnectionPoint point) { point = id == new Guid("00020A01-0000-0000-C000-000000000046") ? this : null; }
    public void GetConnectionInterface(out Guid id) { id = new Guid("00020A01-0000-0000-C000-000000000046"); }
    public void GetConnectionPointContainer(out IConnectionPointContainer container) { container = this; }
    public void Advise(object sink, out int cookie) { Listener = sink; cookie = 1; }
    public void Unadvise(int cookie) { Listener = null; }
    public void EnumConnections(out IEnumConnections all) { all = null; }
    /// <summary>The user clicks twice.  True: the add-in has taken it, and Word does nothing.</summary>
    public bool DoubleClicked()
    {
        var args = new object[] { Selection, false };
        Listener.GetType().GetMethod("WindowBeforeDoubleClick").Invoke(Listener, args);
        return (bool)args[1];
    }

    public static readonly XNamespace W = "http://schemas.openxmlformats.org/wordprocessingml/2006/main", M = "http://schemas.openxmlformats.org/officeDocument/2006/math",
        O = "urn:schemas-microsoft-com:office:office", P = "http://schemas.microsoft.com/office/2006/xmlPackage", R = "http://schemas.openxmlformats.org/package/2006/relationships";
    public List<Item> Story = new List<Item>();
    public List<XElement> Files = new List<XElement>(); // objects and pictures that came with inserted markup
    public List<FakeBookmark> Marks = new List<FakeBookmark>();
    public List<string> Updated = new List<string>();
    public string Version = "16.0";
    public bool HideCodes; // Range.Text without the codes of fields, as Word gives it while they are not shown

    // Every change goes through these two, so that the bookmarks move along.  What is put in at the start of a bookmark
    // comes before it, at its end after it.
    public void Put(int at, IList<Item> items)
    {
        Story.InsertRange(at, items);
        foreach (var m in Marks)
        {
            if (m.End > at || (m.Start == m.End && m.End == at)) m.End += items.Count;
            if (m.Start >= at) m.Start += items.Count;
        }
    }
    public void Take(int at, int n)
    {
        Story.RemoveRange(at, n);
        foreach (var m in Marks) { m.Start -= Math.Max(0, Math.Min(n, m.Start - at)); m.End -= Math.Max(0, Math.Min(n, m.End - at)); }
    }
    /// <summary>Text with fields {code|result}, headings # and ##.</summary>
    public static FakeWord Written(string text)
    {
        var w = new FakeWord("");
        foreach (string line in text.Split('\r').Where(l => l != ""))
        {
            int level = line.TakeWhile(c => c == '#').Count();
            foreach (char c in line.Substring(level) + "\r") w.Story.Add(new Item { C = c == '{' ? '\x13' : c == '|' ? '\x14' : c == '}' ? '\x15' : c, Heading = level });
        }
        return w;
    }
    /// <summary>What a reader sees.</summary>
    public string Shown { get { return System.Text.RegularExpressions.Regex.Replace(Text, "\x13[^\x14]*\x14([^\x15]*)\x15", "$1"); } }
    public bool ScreenUpdating = true;
    public FakeOptions Options = new FakeOptions();
    public FakeUndo UndoRecord; public bool KeepsMarks, KeepsText; public int RefuseFrom = 99, Inserts; // InsertXML fails from that call on
    public FakeDocuments Documents;
    public FakeWindow ActiveWindow = new FakeWindow();
    public FakeDocument ActiveDocument;
    public FakeSelection Selection;

    /// <summary>Keys that are in use: 1792 (Ctrl+Alt+Shift) and the letter.</summary>
    public HashSet<int> UsedKeys = new HashSet<int>();
    public FakeKey FindKey(int code) { return new FakeKey { KeyCategory = UsedKeys.Contains(code) ? 2 : -1 }; }

    public FakeWord(string text)
    {
        foreach (char c in text) Story.Add(new Item { C = c });
        Documents = new FakeDocuments();
        UndoRecord = new FakeUndo { Word = this };
        ActiveDocument = new FakeDocument { Word = this };
        Selection = new FakeSelection { Word = this };
    }

    public void Select(int start, int end) { Selection.Start = start; Selection.End = end; }
    /// <summary>The text; ∎ stands for an equation, ▦ for a table.</summary>
    public string Text { get { return string.Concat(Story.Where(i => !i.Inner).Select(i => i.C)).Replace("\r", "¶"); } }
}

[ComVisible(true)] public class FakeOptions { public bool SmartCutPaste = true; }
[ComVisible(true)] public class FakeUndo
{
    public FakeWord Word; public int Open, Records, Undone;
    public List<Item> Before; public List<FakeBookmark> Marks;
    public void StartCustomRecord(string name)
    {
        Open++; Records++;
        Before = Word.Story.ToList();
        Marks = Word.Marks.Select(m => new FakeBookmark { Word = Word, Name = m.Name, Start = m.Start, End = m.End }).ToList();
    }
    public void EndCustomRecord() { Open--; }
}
[ComVisible(true)] public class FakeWindow { public int Hwnd = 1234; public void ScrollIntoView(object range) { } }
[ComVisible(true)]
public class FakeDocuments
{
    public int Count = 1; public byte[] Added;
    public void Add(string file = null) { Count++; if (file != null) Added = System.IO.File.ReadAllBytes(file); }
}
[ComVisible(true)]
public class FakeDocument
{
    public FakeWord Word;
    public FakeRange Content { get { return new FakeRange(Word, 0, Word.Story.Count); } }
    public string WordOpenXML { get { return Content.WordOpenXML; } }
    public bool Undo(int times) { Word.Story = Word.UndoRecord.Before; Word.Marks = Word.UndoRecord.Marks; Word.UndoRecord.Undone += times; return true; }
    public FakeFields Fields { get { return Content.Fields; } }
    public FakeBookmarks Bookmarks { get { return new FakeBookmarks { Word = Word, From = 0, To = int.MaxValue }; } }
    public FakeRange Range(int start, int end) { var r = new FakeRange(Word, 0, 0); r.SetRange(start, end); return r; }
    public FakeStyles Styles = new FakeStyles();
    public FakeMaths OMaths { get { return Content.OMaths; } }
    public IEnumerable InlineShapes
    {
        get { return Enumerable.Range(0, Word.Story.Count).Where(i => Word.Story[i].Xml != null && Word.Story[i].Xml.Name.LocalName == "object").Select(i => new FakeShape { Range = new FakeRange(Word, i, i + 1) }).ToList(); }
    }
}
[ComVisible(true)] public class FakeShape { public int Type = 1; public FakeOle OLEFormat = new FakeOle(); public FakeRange Range; }
[ComVisible(true)] public class FakeOle { public static string Kind = "Equation.DSMT4", Refuses; public string ProgID { get { if (Refuses != null) throw new COMException(Refuses); return Kind; } } }
[ComVisible(true)]
public class FakeFields : IEnumerable
{
    readonly List<FakeField> all = new List<FakeField>();
    public FakeFields(FakeWord w, int from, int to)
    {
        var open = new Stack<FakeField>();
        for (int i = from; i < to; i++)
        {
            if (w.Story[i].C == '\x13') { var f = new FakeField { Word = w, Begin = w.Story[i] }; open.Push(f); all.Add(f); }
            if (w.Story[i].C == '\x14' && open.Count > 0) open.Peek().Middle = w.Story[i];
            if (w.Story[i].C == '\x15' && open.Count > 0) open.Pop().Last = w.Story[i];
        }
        all.RemoveAll(f => f.Last == null);
    }
    public int Count { get { return all.Count; } }
    public FakeField this[int i] { get { return all[i - 1]; } }
    public IEnumerator GetEnumerator() { return all.GetEnumerator(); }
}
[ComVisible(true)]
public class FakeField
{
    public FakeWord Word; public Item Begin, Middle, Last;
    int At(Item i) { return Word.Story.IndexOf(i); }
    public FakePart Code { get { return new FakePart(Word, At(Begin) + 1, At(Middle)); } }
    public FakePart Result { get { return new FakePart(Word, At(Middle) + 1, At(Last)); } }
    /// <summary>SEQ counts, REF takes what its bookmark shows.</summary>
    public void Update()
    {
        string code = Code.Text.Trim(), shown;
        Word.Updated.Add(code.Split(' ')[0]);
        var start = System.Text.RegularExpressions.Regex.Match(code, @"\\r (\d+)");
        if (code.StartsWith("SEQ"))
        {
            int n = 0;
            foreach (FakeField f in Word.ActiveDocument.Fields)
            {
                string c = f.Code.Text.Trim();
                if (!c.StartsWith("SEQ")) continue;
                var r = System.Text.RegularExpressions.Regex.Match(c, @"\\r (\d+)");
                n = r.Success ? int.Parse(r.Groups[1].Value) : n + 1;
                if (f.Begin == Begin) break;
            }
            shown = n.ToString();
        }
        else if (code.EndsWith("\\p")) shown = "above";
        else
        {
            var mark = Word.Marks.First(m => m.Name == code.Split(' ')[1]);
            shown = System.Text.RegularExpressions.Regex.Replace(mark.Range.Text, "\x13[^\x14]*\x14|[\x13-\x15]", "");
        }
        Result.Text = shown;
    }
}
/// <summary>The code or the result of a field.</summary>
[ComVisible(true)]
public class FakePart
{
    readonly FakeWord word; public int Start, End;
    public FakePart(FakeWord w, int s, int e) { word = w; Start = s; End = e; }
    public string Text
    {
        get { return string.Concat(word.Story.Skip(Start).Take(End - Start).Select(i => i.C)); }
        set
        {
            // The marks of the field itself stay, so a bookmark around it stays around it.
            word.Story.RemoveRange(Start, End - Start);
            word.Story.InsertRange(Start, value.Select(c => new Item { C = c }));
            int by = value.Length - (End - Start);
            foreach (var m in word.Marks) { if (m.Start >= End) m.Start += by; if (m.End >= End) m.End += by; }
            End += by;
        }
    }
}
[ComVisible(true)] public class FakeList { public int ListType = 0, ListValue = 0; public string ListString = ""; }
[ComVisible(true)] public class FakeStyles { public int this[int i] { get { return -1 - i; } } } // -2 is Heading 1
[ComVisible(true)]
public class FakeFind
{
    public FakeWord Word; public FakeRange Range;
    public string Text; public bool Format, Forward; public int Wrap, Style;
    public void ClearFormatting() { }
    bool used;
    public bool Execute()
    {
        for (int i = used ? Range.End : Range.Start; i < Word.Story.Count; i++)
        {
            if (Word.Story[i].Heading != Style) continue;
            int end = i;
            while (!Word.Story[end].Ends) end++;
            Range.Start = i; Range.End = end + 1; used = true;
            return true;
        }
        return false;
    }
}
[ComVisible(true)] public class FakeSelection
{
    public FakeWord Word; public int Start, End;
    /// <summary>7: an object is selected, 1: only the cursor, 2: text.</summary>
    public int Type { get { return InlineShapes.Count == 1 && End - Start == 1 ? 7 : Start == End ? 1 : 2; } }
    public FakeShapes InlineShapes { get { return new FakeShapes { All = Word.ActiveDocument.InlineShapes.Cast<FakeShape>().Where(s => s.Range.Start >= Start && s.Range.End <= End).ToList() }; } }
    public FakeRange Range { get { return new FakeRange(Word, Start, End); } }
}
[ComVisible(true)] public class FakeShapes { public List<FakeShape> All; public int Count { get { return All.Count; } } public FakeShape this[int i] { get { return All[i - 1]; } } }
[ComVisible(true)] public class FakeFont { public float Size = 11; }
[ComVisible(true)] public class FakeMath { public FakeRange Range; }
[ComVisible(true)]
public class FakeMaths : IEnumerable
{
    public List<FakeMath> All; public int Count { get { return All.Count; } } public FakeMath this[int i] { get { return All[i - 1]; } }
    public IEnumerator GetEnumerator() { return All.GetEnumerator(); }
}
[ComVisible(true)]
public class FakeParagraphs : IEnumerable
{
    public IEnumerator GetEnumerator()
    {
        var all = new List<FakeParagraph>();
        for (int at = Start; at < Math.Max(End, Start + 1); at = all.Last().Range.End) all.Add(new FakeParagraph(Word, at));
        return all.GetEnumerator();
    }
    public FakeWord Word; public int Start, End;
    public FakeParagraph this[int i] { get { return new FakeParagraph(Word, Start); } }
    public FakeParagraph Last { get { return new FakeParagraph(Word, Math.Max(Start, End > Start ? End - 1 : End)); } }
}
[ComVisible(true)]
public class FakeParagraph
{
    readonly FakeWord word; readonly int start, end;
    public int Alignment;
    public FakeParagraph(FakeWord w, int at)
    {
        word = w;
        start = end = Math.Min(at, w.Story.Count - 1);
        while (start > 0 && !w.Story[start - 1].Ends && !w.Story[start - 1].Table) start--;
        while (!w.Story[end].Ends) end++;
        end++;
    }
    public FakeRange Range { get { return new FakeRange(word, start, end); } }
    public FakeParagraph Next() { return new FakeParagraph(word, end); }
}

[ComVisible(true)]
public class FakeRange
{
    readonly FakeWord word;
    public int Start, End;
    public FakeRange(FakeWord w, int s, int e) { word = w; Start = s; End = e; }
    public FakeFont Font = new FakeFont();
    public int StoryType = 1;
    public FakeFields Fields { get { return new FakeFields(word, Start, End); } }
    public FakeBookmarks Bookmarks { get { return new FakeBookmarks { Word = word, From = Start, To = End }; } }
    public FakeList ListFormat = new FakeList();
    FakeFind find;
    public FakeFind Find { get { return find ?? (find = new FakeFind { Word = word, Range = this }); } }
    public void Collapse(int to) { if (to == 0) Start = End; else End = Start; }
    public void InsertBefore(string s) { word.Put(Start, s.Select(c => new Item { C = c }).ToList()); End += s.Length; }
    public void InsertAfter(string s) { word.Put(End, s.Select(c => new Item { C = c }).ToList()); End += s.Length; }
    public int StoryLength { get { return word.Story.Count; } }
    public string Text
    {
        get
        {
            if (End == Start) return null;
            string all = string.Concat(word.Story.Skip(Start).Take(End - Start).Select(i => i.C));
            return word.HideCodes ? System.Text.RegularExpressions.Regex.Replace(all, "\x13[^\x14]*(\x14|$)|\x15", "") : all;
        }
        set
        {
            if (word.KeepsText) throw new COMException("Cannot edit Range.");
            word.Take(Start, End - Start);
            End = Start;
        }
    }
    public FakeParagraphs Paragraphs { get { return new FakeParagraphs { Word = word, Start = Start, End = End }; } }
    public FakeMaths OMaths
    {
        get
        {
            int to = Math.Max(End, Start + 1); // the cursor just before an equation counts as in it
            return new FakeMaths { All = Enumerable.Range(Start, Math.Max(0, Math.Min(to, word.Story.Count) - Start)).Where(i => word.Story[i].Xml != null && word.Story[i].Xml.Name.LocalName.StartsWith("oMath"))
                .Select(i => new FakeMath { Range = new FakeRange(word, i, i + (i + 1 < word.Story.Count && word.Story[i + 1].Inner ? 2 : 1)) }).ToList() };
        }
    }
    public void SetRange(int s, int e)
    {
        if (s < 0 || e < s || e > word.Story.Count) throw new COMException("Value out of range");
        Start = s; End = e;
    }
    public void MoveEnd(int unit, int by) { End += by; }
    public void Select() { word.Select(Start, End); }
    public bool Information(int what) { return false; }
    public void Delete()
    {
        Func<int, bool> cuts = at => at < word.Story.Count && word.Story[at].Inner;
        if (cuts(Start) || cuts(Math.Max(End, Start + 1))) throw new COMException("Cannot edit Range.");
        if (word.KeepsMarks && End == Start + 1 && word.Story[Start].Ends) throw new COMException("Cannot edit Range.");
        int n = Math.Max(1, End - Start); // as in Word, an empty range takes the next character
        if (End >= word.Story.Count) n = word.Story.Count - 1 - Start; // the last paragraph mark stays
        word.Take(Start, n);
        End = Start;
    }
    public void InsertParagraphAfter() { word.Put(End, new[] { new Item { C = '\r' } }); End++; }
    public void InsertXML(string xml)
    {
        if (word.Inserts++ >= word.RefuseFrom) throw new InvalidOperationException("refused");
        var parts = XDocument.Parse(xml, LoadOptions.PreserveWhitespace).Root.Elements(FakeWord.P + "part").ToList();
        word.Files.AddRange(parts.Where(p => !((string)p.Attribute(FakeWord.P + "name")).EndsWith("/document.xml") && (string)p.Attribute(FakeWord.P + "name") != "/_rels/.rels"));
        var body = parts.First(p => (string)p.Attribute(FakeWord.P + "name") == "/word/document.xml").Descendants(FakeWord.W + "body").First();
        var made = new List<Item>();
        foreach (var e in body.Elements())
        {
            if (e.Name == FakeWord.W + "tbl") { made.Add(new Item { C = '▦', Xml = e, Table = true }); continue; }
            foreach (var k in e.Elements().Where(k => k.Name != FakeWord.W + "pPr"))
            {
                if (k.Name.Namespace == FakeWord.M)
                {
                    made.Add(new Item { C = '∎', Xml = k });
                    var last = k.DescendantsAndSelf(FakeWord.M + "oMath").Last().Elements().LastOrDefault();
                    if (last != null && last.Name != FakeWord.M + "r") made.Add(new Item { C = '\r', Inner = true });
                }
                else if (k.Descendants(FakeWord.W + "object").Any()) made.Add(new Item { C = '∎', Xml = k.Descendants(FakeWord.W + "object").First() });
                else foreach (var t in k.Descendants(FakeWord.W + "t")) made.AddRange(t.Value.Select(c => new Item { C = c }));
            }
            made.Add(new Item { C = '\r' });
        }
        word.Put(Start, made);
        End = Start + made.Count;
    }
    public string WordOpenXML
    {
        get
        {
            var body = new XElement(FakeWord.W + "body");
            var p = new XElement(FakeWord.W + "p");
            foreach (var i in word.Story.Skip(Start).Take(End - Start))
            {
                if (i.Inner) continue;
                if (i.C == '\r') { body.Add(p); p = new XElement(FakeWord.W + "p"); }
                else if (i.Table) body.Add(i.Xml);
                else if (i.Xml != null) p.Add(i.Xml.Name.Namespace == FakeWord.M ? i.Xml : new XElement(FakeWord.W + "r", i.Xml));
                else p.Add(new XElement(FakeWord.W + "r", new XElement(FakeWord.W + "t", new XAttribute(XNamespace.Xml + "space", "preserve"), i.C.ToString())));
            }
            if (p.HasElements) body.Add(p);
            Func<string, string, XElement, XElement> part = (n, t, x) => new XElement(FakeWord.P + "part", new XAttribute(FakeWord.P + "name", n), new XAttribute(FakeWord.P + "contentType", t), new XElement(FakeWord.P + "xmlData", x));
            var rels = new XElement(FakeWord.R + "Relationships", new XAttribute("xmlns", FakeWord.R.NamespaceName), new XElement(FakeWord.R + "Relationship", new XAttribute("Id", "rId1"),
                new XAttribute("Type", "http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument"), new XAttribute("Target", "word/document.xml")));
            // the names that Word uses
            var names = new[] { Tuple.Create("pkg", FakeWord.P), Tuple.Create("w", FakeWord.W), Tuple.Create("m", FakeWord.M), Tuple.Create("o", FakeWord.O),
                Tuple.Create("v", (XNamespace)"urn:schemas-microsoft-com:vml"), Tuple.Create("r", (XNamespace)"http://schemas.openxmlformats.org/officeDocument/2006/relationships") }.Select(n => new XAttribute(XNamespace.Xmlns + n.Item1, n.Item2.NamespaceName));
            return new XElement(FakeWord.P + "package", names, part("/_rels/.rels", "application/vnd.openxmlformats-package.relationships+xml", rels),
                part("/word/document.xml", "application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml", new XElement(FakeWord.W + "document", body)), word.Files.GroupBy(f => (string)f.Attribute(FakeWord.P + "name")).Select(g => g.Last())).ToString(SaveOptions.DisableFormatting);
        }
    }
}
