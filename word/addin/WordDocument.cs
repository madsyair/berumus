// What the pane can do with the open document.  Word's objects are called by name, so that this runs in any version.
using System;
using System.Collections.Generic;
using System.IO;
using System.Linq;
using System.Text.RegularExpressions;

namespace FormulaInk
{
    public class WordDocument
    {
        const int WithInTable = 12, Centred = 1, EmbeddedObject = 1;
        readonly dynamic word;
        public WordDocument(object word) { this.word = word; }

        /// <summary>An answer in words; the message is the name of a text of the pane.</summary>
        public class Refused : Exception { public Refused(string key) : base(key) { } }

        public object Do(string op, IDictionary<string, object> q)
        {
            if (word.Documents.Count == 0) throw new Refused("err.nodocument");
            switch (op)
            {
                case "selection": return Selection();
                case "above": return Above();
                case "body": return (string)word.ActiveDocument.Content.WordOpenXML;
                case "document": return Convert.ToBase64String(FlatFile.ToDocx((string)word.ActiveDocument.WordOpenXML));
                case "open": return Open(Convert.FromBase64String((string)q["data"]));
                case "replace": return Change(() => Insert(At((int)q["start"], (int)q["end"]), (string)q["xml"]));
                case "block": return Change(() => Block((string)q["xml"], (bool)q["centred"]));
                case "renew": return Change(Renew);
                case "step": return Step((int)q["by"]);
                case "goto": return GoTo((string)q["kind"], (int)q["nth"]);
            }
            throw new ArgumentException(op);
        }

        /// <summary>One entry in Word's list of things to undo, and nothing to see until it is done.</summary>
        object Change(Action job)
        {
            dynamic undo = word.UndoRecord, options = word.Options;
            bool smart = options.SmartCutPaste, live = word.ScreenUpdating;
            undo.StartCustomRecord("FormulaInk");
            try
            {
                options.SmartCutPaste = false; // else Word also takes the space beside what is deleted
                word.ScreenUpdating = false;
                job();
            }
            finally
            {
                options.SmartCutPaste = smart;
                word.ScreenUpdating = live;
                undo.EndCustomRecord();
            }
            return true;
        }

        // ------------------------------------------------------------ reading

        object Selection()
        {
            dynamic range = word.Selection.Range;
            // The cursor in an equation, or a part of one, means that equation.
            if (range.OMaths.Count == 1)
            {
                dynamic math = range.OMaths[1].Range;
                if (math.Start <= range.Start && math.End >= range.End) range = math;
            }
            string text = range.Text ?? "";
            if (text.Length > 1 && text.EndsWith("\r", StringComparison.Ordinal)) { range.MoveEnd(1, -1); text = range.Text ?? ""; }
            dynamic para = range.Paragraphs[1].Range;
            float size = range.Font.Size;
            return new Dictionary<string, object>
            {
                { "start", (int)range.Start }, { "end", (int)range.End }, { "text", text },
                { "xml", range.Start == range.End ? "" : (string)range.WordOpenXML },
                { "size", size > 0 && size < 1639 ? size : 0 }, // 9999999: several sizes
                { "paraStart", (int)para.Start }, { "paraEnd", (int)para.End - 1 }, { "paraXml", (string)para.WordOpenXML },
            };
        }

        /// <summary>A range in the part of the document where the cursor is: the text, a footnote, a header.</summary>
        dynamic At(int start, int end)
        {
            dynamic r = word.Selection.Range;
            r.SetRange(start, end);
            return r;
        }

        string Above()
        {
            dynamic last = word.Selection.Range.Paragraphs.Last.Range;
            // An empty paragraph is used as it is; otherwise the equation comes below this one.
            int end = last.End - last.Start <= 1 ? last.Start : last.End;
            return end == 0 ? "" : (string)At(0, end).WordOpenXML;
        }

        // ------------------------------------------------------------ writing

        /// <summary>Put markup at a range.  Word ends inserted markup with a paragraph mark; that one is taken out again.</summary>
        void Insert(dynamic range, string xml)
        {
            if (range.End > range.Start) range.Delete();
            int start = range.Start, before = range.StoryLength;
            dynamic place = At(start, start);
            place.InsertXML(xml);
            int end = start + ((int)At(start, start).StoryLength - before);
            for (int i = 0; i < 2 && end > start; i++)
            {
                dynamic tail = At(end - 1, end);
                if ((string)tail.Text != "\r" || (bool)tail.Information(WithInTable) != InTable(end)) break;
                int length = tail.StoryLength;
                tail.Delete();
                int now = At(start, start).StoryLength;
                if (now >= length) break; // Word keeps this one, as before a table
                end -= length - now;
            }
            At(end, end).Select();
        }

        bool InTable(int position) { return (bool)At(position, position).Information(WithInTable); }

        void Block(string xml, bool centred)
        {
            dynamic para = word.Selection.Range.Paragraphs.Last;
            if (para.Range.End - para.Range.Start > 1)
            {
                para.Range.InsertParagraphAfter();
                para = para.Next();
            }
            if (centred) para.Alignment = Centred;
            Insert(At(para.Range.Start, para.Range.Start), xml);
        }

        /// <summary>Update the numbers, then what refers to them.</summary>
        void Renew()
        {
            dynamic fields = word.ActiveDocument.Fields;
            int count = fields.Count;
            foreach (string kind in new[] { @"^\s*(SEQ\s+""?Equation|STYLEREF\s)", @"^\s*REF\s" })
                for (int i = 1; i <= count; i++)
                    if (Regex.IsMatch((string)fields[i].Code.Text ?? "", kind, RegexOptions.IgnoreCase)) fields[i].Update();
        }

        bool Open(byte[] data)
        {
            string folder = Path.Combine(Path.GetTempPath(), "FormulaInk"), file = Path.Combine(folder, Guid.NewGuid().ToString("N") + ".docx");
            Directory.CreateDirectory(folder);
            File.WriteAllBytes(file, data);
            try { word.Documents.Add(file); } // a new document without a name; the open one stays as it is
            finally { try { File.Delete(file); } catch (IOException) { } }
            return true;
        }

        // ------------------------------------------------------------ going from equation to equation

        List<dynamic> Equations(string kind)
        {
            var found = new List<dynamic>();
            dynamic doc = word.ActiveDocument;
            if (kind != "mathtype") foreach (dynamic m in doc.OMaths) found.Add(m.Range);
            if (kind != "word")
                foreach (dynamic s in doc.InlineShapes)
                    if (s.Type == EmbeddedObject && Regex.IsMatch((string)s.OLEFormat.ProgID ?? "", "^(Equation|MathType)", RegexOptions.IgnoreCase)) found.Add(s.Range);
            return found;
        }

        string Show(dynamic range)
        {
            range.Select();
            word.ActiveWindow.ScrollIntoView(range);
            return range.WordOpenXML;
        }

        string GoTo(string kind, int nth)
        {
            var all = Equations(kind);
            if (nth >= all.Count) throw new Refused("err.nomore");
            return Show(all[nth]);
        }

        string Step(int by)
        {
            dynamic here = word.Selection.Range;
            int start = here.Start, end = here.End;
            var all = Equations(null).OrderBy(r => (int)r.Start).ToList();
            var ahead = by > 0 ? all.Where(r => (int)r.Start >= end && (int)r.End > end) : all.Where(r => (int)r.End <= start && (int)r.Start < start).Reverse();
            dynamic to = ahead.FirstOrDefault();
            if (to == null) throw new Refused("err.nomore");
            return Show(to);
        }
    }
}
