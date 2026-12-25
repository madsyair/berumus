// As much of Word's object model as the add-in uses, on a list of characters.  An equation is one character with its
// markup.  Like Word, InsertXML ends what it inserts with a paragraph mark.
using System;
using System.Collections;
using System.Collections.Generic;
using System.Linq;
using System.Runtime.InteropServices;
using System.Xml.Linq;

public class Item { public char C; public XElement Xml; public bool Table; }

[ComVisible(true)]
public class FakeWord
{
    public static readonly XNamespace W = "http://schemas.openxmlformats.org/wordprocessingml/2006/main", M = "http://schemas.openxmlformats.org/officeDocument/2006/math",
        O = "urn:schemas-microsoft-com:office:office", P = "http://schemas.microsoft.com/office/2006/xmlPackage", R = "http://schemas.openxmlformats.org/package/2006/relationships";
    public List<Item> Story = new List<Item>();
    public List<XElement> Files = new List<XElement>(); // objects and pictures that came with inserted markup
    public string Version = "16.0";
    public bool ScreenUpdating = true;
    public FakeOptions Options = new FakeOptions();
    public FakeUndo UndoRecord = new FakeUndo();
    public FakeDocuments Documents;
    public FakeWindow ActiveWindow = new FakeWindow();
    public FakeDocument ActiveDocument;
    public FakeSelection Selection;

    public FakeWord(string text)
    {
        foreach (char c in text) Story.Add(new Item { C = c });
        Documents = new FakeDocuments();
        ActiveDocument = new FakeDocument { Word = this };
        Selection = new FakeSelection { Word = this };
    }

    public void Select(int start, int end) { Selection.Start = start; Selection.End = end; }
    /// <summary>The text; ∎ stands for an equation, ▦ for a table.</summary>
    public string Text { get { return string.Concat(Story.Select(i => i.C)).Replace("\r", "¶"); } }
}

[ComVisible(true)] public class FakeOptions { public bool SmartCutPaste = true; }
[ComVisible(true)] public class FakeUndo { public int Open, Records; public void StartCustomRecord(string name) { Open++; Records++; } public void EndCustomRecord() { Open--; } }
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
    public FakeFields Fields = new FakeFields();
    public FakeMaths OMaths { get { return Content.OMaths; } }
    public IEnumerable InlineShapes
    {
        get { return Enumerable.Range(0, Word.Story.Count).Where(i => Word.Story[i].Xml != null && Word.Story[i].Xml.Name.LocalName == "object").Select(i => new FakeShape { Range = new FakeRange(Word, i, i + 1) }).ToList(); }
    }
}
[ComVisible(true)] public class FakeShape { public int Type = 1; public FakeOle OLEFormat = new FakeOle(); public FakeRange Range; }
[ComVisible(true)] public class FakeOle { public string ProgID = "Equation.DSMT4"; }
[ComVisible(true)] public class FakeFields { public int Count = 2; public List<string> Updated = new List<string>(); public FakeField this[int i] { get { return new FakeField { Code = new FakeCode { Text = i == 1 ? " REF Eq_1 \\h " : " SEQ Equation " }, All = this }; } } }
[ComVisible(true)] public class FakeCode { public string Text; }
[ComVisible(true)] public class FakeField { public FakeCode Code; public FakeFields All; public void Update() { All.Updated.Add(Code.Text.Trim().Split(' ')[0]); } }
[ComVisible(true)] public class FakeSelection { public FakeWord Word; public int Start, End; public FakeRange Range { get { return new FakeRange(Word, Start, End); } } }
[ComVisible(true)] public class FakeFont { public float Size = 11; }
[ComVisible(true)] public class FakeMath { public FakeRange Range; }
[ComVisible(true)]
public class FakeMaths : IEnumerable
{
    public List<FakeMath> All; public int Count { get { return All.Count; } } public FakeMath this[int i] { get { return All[i - 1]; } }
    public IEnumerator GetEnumerator() { return All.GetEnumerator(); }
}
[ComVisible(true)]
public class FakeParagraphs
{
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
        while (start > 0 && w.Story[start - 1].C != '\r' && !w.Story[start - 1].Table) start--;
        while (w.Story[end].C != '\r') end++;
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
    public int StoryLength { get { return word.Story.Count; } }
    public string Text { get { return End == Start ? null : string.Concat(word.Story.Skip(Start).Take(End - Start).Select(i => i.C)); } }
    public FakeParagraphs Paragraphs { get { return new FakeParagraphs { Word = word, Start = Start, End = End }; } }
    public FakeMaths OMaths
    {
        get
        {
            int to = Math.Max(End, Start + 1); // the cursor just before an equation counts as in it
            return new FakeMaths { All = Enumerable.Range(Start, Math.Max(0, Math.Min(to, word.Story.Count) - Start)).Where(i => word.Story[i].Xml != null && word.Story[i].Xml.Name.LocalName.StartsWith("oMath"))
                .Select(i => new FakeMath { Range = new FakeRange(word, i, i + 1) }).ToList() };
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
        int n = Math.Max(1, End - Start); // as in Word, an empty range takes the next character
        if (End >= word.Story.Count) n = word.Story.Count - 1 - Start; // the last paragraph mark stays
        word.Story.RemoveRange(Start, n);
        End = Start;
    }
    public void InsertParagraphAfter() { word.Story.Insert(End, new Item { C = '\r' }); End++; }
    public void InsertXML(string xml)
    {
        var parts = XDocument.Parse(xml, LoadOptions.PreserveWhitespace).Root.Elements(FakeWord.P + "part").ToList();
        word.Files.AddRange(parts.Where(p => !((string)p.Attribute(FakeWord.P + "name")).EndsWith("/document.xml") && (string)p.Attribute(FakeWord.P + "name") != "/_rels/.rels"));
        var body = parts.First(p => (string)p.Attribute(FakeWord.P + "name") == "/word/document.xml").Descendants(FakeWord.W + "body").First();
        var made = new List<Item>();
        foreach (var e in body.Elements())
        {
            if (e.Name == FakeWord.W + "tbl") { made.Add(new Item { C = '▦', Xml = e, Table = true }); continue; }
            foreach (var k in e.Elements().Where(k => k.Name != FakeWord.W + "pPr"))
            {
                if (k.Name.Namespace == FakeWord.M) made.Add(new Item { C = '∎', Xml = k });
                else if (k.Descendants(FakeWord.W + "object").Any()) made.Add(new Item { C = '∎', Xml = k.Descendants(FakeWord.W + "object").First() });
                else foreach (var t in k.Descendants(FakeWord.W + "t")) made.AddRange(t.Value.Select(c => new Item { C = c }));
            }
            made.Add(new Item { C = '\r' });
        }
        word.Story.InsertRange(Start, made);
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
