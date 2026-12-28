// What the pane can do with the open document.  Word's objects are called by name, so that this runs in any version.
using System;
using System.Collections;
using System.Collections.Generic;
using System.IO;
using System.Linq;
using System.Runtime.InteropServices;
using System.Text.RegularExpressions;

namespace Berumus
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
                case "texts": return Texts((bool)q["all"]);
                case "swap": return Swap(((IEnumerable)q["items"]).Cast<IDictionary<string, object>>().ToList());
                case "block": return Change(() => Block((string)q["xml"], (bool)q["centred"]));
                case "numbers": return NumberEvents();
                case "renumber": return Change(() => Renumber((string)q["brackets"], ((IEnumerable)q["numbers"]).Cast<IDictionary<string, object>>().ToList()));
                case "point": return Change(() => SetPoint((string)q["name"]));
                case "unpoint": return Change(() => word.ActiveDocument.Bookmarks[(string)q["name"]].Delete());
                case "gopoint": return Show(word.ActiveDocument.Bookmarks[(string)q["name"]].Range) != null;
                case "step": return Step((int)q["by"]);
                case "goto": return GoTo((string)q["kind"], (int)q["nth"]);
            }
            throw new ArgumentException(op);
        }

        /// <summary>One entry in Word's list of things to undo, and nothing to see until it is done.</summary>
        object Change(Action job)
        {
            dynamic undo = word.UndoRecord, options = word.Options;
            bool smart = options.SmartCutPaste, live = word.ScreenUpdating, done = false;
            string before = Everything();
            undo.StartCustomRecord("Berumus");
            try
            {
                options.SmartCutPaste = false; // else Word also takes the space beside what is deleted
                word.ScreenUpdating = false;
                job();
                done = true;
            }
            finally
            {
                options.SmartCutPaste = smart;
                word.ScreenUpdating = live;
                undo.EndCustomRecord();
                // What Word refused halfway is taken back.  Without a change there is nothing of ours to undo.
                if (!done) try { if (Everything() != before) word.ActiveDocument.Undo(1); } catch (Exception) { }
            }
            return true;
        }

        /// <summary>The text of the document and of the footnote or header with the cursor.</summary>
        string Everything()
        {
            dynamic range = word.Selection.Range;
            string text = (string)word.ActiveDocument.Content.Text;
            return (int)range.StoryType == 1 ? text : text + "\0" + (string)At(0, (int)range.StoryLength).Text;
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
            if (range.End - range.Start > 1 && EndsParagraph(range)) { range.MoveEnd(1, -1); text = range.Text ?? ""; }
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

        // ------------------------------------------------------------ LaTeX in the text

        static readonly Regex Marked = new Regex(@"\$|\\[(\[]|\[/(la)?tex\]", RegexOptions.IgnoreCase);

        /// <summary>The paragraphs with LaTeX in the selection, around the cursor or, for all without a selection, in the whole text.</summary>
        object Texts(bool all)
        {
            dynamic range = word.Selection.Range;
            bool chosen = range.End > range.Start;
            if (all && !chosen && (int)range.StoryType != 1) Main(0, 0).Select(); // the text itself, not a footnote or header
            int from = range.Start, to = range.End, cursor = 0;
            var items = new List<object>();
            foreach (dynamic p in (all && !chosen ? word.ActiveDocument.Content : range).Paragraphs)
            {
                dynamic r = p.Range;
                int start = r.Start, end = r.End;
                if (chosen) { start = Math.Max(start, from); end = Math.Min(end, to); r = At(start, end); }
                string text = ((string)r.Text ?? "").TrimEnd('\r', '\a');
                if (!Marked.IsMatch(text)) continue;
                if (!all && !chosen) cursor = Length(start, from);
                float size = r.Font.Size;
                items.Add(new Dictionary<string, object> { { "start", start }, { "end", end }, { "text", text }, { "size", size > 0 && size < 1639 ? size : 0 } });
            }
            return new Dictionary<string, object> { { "items", items }, { "cursor", cursor } };
        }

        int Length(int start, int end) { return end <= start ? 0 : ((string)At(start, end).Text ?? "").Length; }

        /// <summary>The place in the document of a character of a text.  Fields and hidden marks take room there that the
        /// text does not show.  last: behind the character before it, else in front of the character.</summary>
        int Place(int start, int end, int at, bool last)
        {
            if (Length(start, start + at) == at && Length(start, end) == end - start) return start + at;
            int low = start, high = end; // the first place with that much text before it
            while (low < high)
            {
                int middle = (low + high) / 2;
                if (Length(start, middle) < at + (last ? 0 : 1)) low = middle + 1; else high = middle;
            }
            return last ? low : Math.Max(start, low - 1);
        }

        /// <summary>Put markup in the place of pieces of text, all in one step.</summary>
        object Swap(List<IDictionary<string, object>> items)
        {
            var places = items.Select(i =>
            {
                int start = (int)i["start"], end = (int)i["end"], from = Place(start, end, (int)i["from"], false), to = Place(start, end, (int)i["to"], true);
                if (from >= to || (string)At(from, to).Text != (string)i["text"]) throw new Refused("err.changed");
                return Tuple.Create(from, to, (string)i["xml"]);
            }).OrderByDescending(p => p.Item1).ToList(); // backwards, so that the places of those still to come stay true
            return Change(() => { foreach (var p in places) Insert(At(p.Item1, p.Item2), p.Item3); });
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
                if (!EndsParagraph(tail) || (bool)tail.Information(WithInTable) != InTable(end)) break;
                int length = tail.StoryLength;
                if (!Remove(tail, end, start, before)) break;
                int now = At(start, start).StoryLength;
                if (now >= length) break; // Word keeps this one, as before a table
                end -= length - now;
            }
            At(end, end).Select();
        }

        /// <summary>Take out the paragraph mark at the end of inserted markup.  Should Word refuse, an empty line more is
        /// better than no equation; within a line it would split the text, so there the refusal is passed on.</summary>
        bool Remove(dynamic mark, int end, int start, int before)
        {
            try { mark.Delete(); return true; }
            catch (COMException refused)
            {
                // Where it was, for a report; of the text only the control characters.
                string near = Regex.Replace((string)At(Math.Max(start, end - 6), end).Text ?? "", "[^\x00-\x1f]", "x").Replace("\r", "P");
                Log.Write("mark kept: " + refused.Message + " at " + start + "-" + end + ", story " + before + " to " + (int)mark.StoryLength + ", ends " + near);
                try { mark.Text = ""; return true; }
                catch (COMException) { }
                dynamic next = At(end, end).Paragraphs[1].Range;
                if ((int)next.Start == end && (int)next.End - end <= 1) return false;
                throw;
            }
        }

        /// <summary>Is the last character the mark of a paragraph?  Word shows the end of a fraction and of other structures
        /// in an equation as \r too, and refuses to delete it alone ("Cannot edit Range").</summary>
        static bool EndsParagraph(dynamic range)
        {
            string text = range.Text ?? "";
            return text.EndsWith("\r", StringComparison.Ordinal) && (int)range.Paragraphs.Last.Range.End == (int)range.End;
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

        // ------------------------------------------------------------ equation numbers (src/numbering.js decides what they are)

        class Number
        {
            public dynamic Field;
            public string Code, Mark, Prefix;
            public int From, Start, End, Chapter; // the number of the chapter, the field; the chapter as a field
        }

        const string Openers = "([{<", Closers = ")]}>";
        static readonly Regex Typed = new Regex(@"(?:^|[(\[{<\s])((?:(?:\d{1,3}|[A-Z])[.\-]){1,2})$");

        /// <summary>A range in the main text, wherever the cursor is.</summary>
        dynamic Main(int start, int end) { return word.ActiveDocument.Range(start, end); }
        string TextAt(int start, int end)
        {
            if (start < 0 || end > (int)word.ActiveDocument.Content.End) return "";
            return (string)Main(start, end).Text ?? "";
        }

        List<Number> Numbers()
        {
            dynamic doc = word.ActiveDocument;
            var marks = new List<Tuple<string, int, int>>();
            foreach (dynamic b in doc.Bookmarks)
                if (((string)b.Name).StartsWith("Eq_", StringComparison.Ordinal)) marks.Add(Tuple.Create((string)b.Name, (int)b.Start, (int)b.End));
            var found = new List<Number>();
            var chapters = new Dictionary<int, int>(); // the numbers of chapters in Word's own captions: end, start
            foreach (dynamic f in doc.Fields)
                if (Regex.IsMatch((string)f.Code.Text ?? "", @"^\s*STYLEREF\s", RegexOptions.IgnoreCase)) chapters[(int)f.Result.End + 1] = (int)f.Code.Start - 1;
            foreach (dynamic f in doc.Fields)
            {
                string code = (string)f.Code.Text ?? "";
                if (!Regex.IsMatch(code, @"^\s*SEQ\s+""?Equation""?(\s|$)", RegexOptions.IgnoreCase) || Regex.IsMatch(code, @"\\c\b", RegexOptions.IgnoreCase)) continue;
                var n = new Number { Field = f, Code = code.Trim(), Start = (int)f.Code.Start - 1, End = (int)f.Result.End + 1 };
                n.Chapter = n.Start;
                if (Regex.IsMatch(code, @"\\s\b", RegexOptions.IgnoreCase))
                    while (chapters.ContainsKey(n.Chapter - 1) && Regex.IsMatch(TextAt(n.Chapter - 1, n.Chapter), "^[.:\u2013\u2014-]$")) n.Chapter = chapters[n.Chapter - 1];
                var mark = marks.Where(m => m.Item2 <= n.Start && m.Item3 >= n.End && OnlyNumber(m.Item2, n)).OrderBy(m => m.Item3 - m.Item2).FirstOrDefault();
                if (mark != null) { n.Mark = mark.Item1; n.From = mark.Item2; }
                else if (n.Chapter < n.Start) n.From = n.Chapter;
                else
                {
                    int before = Math.Max((int)Main(n.Start, n.Start).Paragraphs[1].Range.Start, n.Start - 10);
                    var typed = Typed.Match(before < n.Start ? TextAt(before, n.Start) : "");
                    n.From = n.Start - (typed.Success ? typed.Groups[1].Length : 0);
                }
                // Up to 1.5.1 the chapter was a field of its own; what it shows is wanted, not its code.
                n.Prefix = n.From == n.Start ? "" : Shown(TextAt(n.From, n.Start));
                if (Regex.IsMatch(code, @"\\s\b") && !Regex.IsMatch(n.Prefix, @"^(\d+|[A-Z])[.\-]")) n.Prefix = "1" + (n.Prefix.EndsWith("-", StringComparison.Ordinal) ? "-" : ".");
                found.Add(n);
            }
            return found.OrderBy(n => n.Start).ToList();
        }

        /// <summary>Text with what its fields show, without their codes.</summary>
        static string Shown(string text) { return Regex.Replace(text, "\x13[^\x14\x15]*\x14|[\x13-\x15]", "").Trim(); }

        /// <summary>Does nothing but the number of the chapter stand between this place and the number?  A bookmark
        /// that a user put around more, such as a sentence, is not ours to change.</summary>
        bool OnlyNumber(int from, Number n)
        {
            if (from == n.Start || from == n.Chapter) return true;
            if (n.Start - from > 400) return false;
            return Regex.IsMatch(Shown(TextAt(from, n.Start)), @"^(?:(?:\d{1,6}|[A-Z])[.\-]){0,2}$");
        }

        object NumberEvents()
        {
            var all = new List<Tuple<int, Dictionary<string, object>>>();
            for (int level = 1; level <= 2; level++) Headings(level, all);
            foreach (dynamic b in word.ActiveDocument.Bookmarks)
            {
                string name = b.Name;
                if (!name.StartsWith("EqSet_", StringComparison.Ordinal)) continue;
                string text = (string)b.Range.Paragraphs[1].Range.Text ?? "";
                all.Add(Tuple.Create((int)b.Start, new Dictionary<string, object> { { "name", name }, { "text", text.Trim() } }));
            }
            foreach (var n in Numbers())
            {
                var from = Regex.Match(n.Code, @"\\r\s*(\d+)", RegexOptions.IgnoreCase); // a start chosen by the user
                all.Add(Tuple.Create(n.Start, new Dictionary<string, object> { { "number", true }, { "prefix", n.Prefix }, { "brackets", Around(n.From, n.End) },
                    { "start", from.Success ? int.Parse(from.Groups[1].Value) : 0 } }));
            }
            // A point in a heading comes after that heading.
            return all.OrderBy(e => e.Item1).Select(e => e.Item2).ToList();
        }

        /// <summary>The paragraphs with the style Heading 1 or 2, with the number a list gives them.</summary>
        void Headings(int level, List<Tuple<int, Dictionary<string, object>>> all)
        {
            const int Style = -1;
            dynamic range = word.ActiveDocument.Content, find = range.Find;
            find.ClearFormatting();
            find.Text = "";
            find.Format = true;
            find.Forward = true;
            find.Wrap = 0;
            find.Style = word.ActiveDocument.Styles[Style - level];
            int last = -1;
            while ((bool)find.Execute() && (int)range.End > last)
            {
                foreach (dynamic p in range.Paragraphs)
                {
                    dynamic r = p.Range;
                    string text = ((string)r.Text ?? "").Trim('\r', '\a', ' ');
                    if ((int)r.Start < last || text == "") continue;
                    int kind = r.ListFormat.ListType, value = kind == 0 || kind == 2 || kind == 6 ? 0 : (int)r.ListFormat.ListValue; // 2, 6: bullets
                    string shown = value == 0 ? "" : (string)r.ListFormat.ListString ?? "";
                    if (!Regex.IsMatch(shown, "[A-Za-z0-9]")) value = 0; // a list without visible numbers
                    var letter = Regex.Match(shown, @"(?:^|[^A-Za-z])([A-Za-z])[^A-Za-z]*$");
                    all.Add(Tuple.Create((int)r.Start, new Dictionary<string, object> { { "heading", level }, { "text", text }, { "list", value },
                        { "letters", letter.Success && char.ToUpperInvariant(letter.Groups[1].Value[0]) - 'A' + 1 == value } }));
                }
                last = range.End;
                range.Collapse(0);
            }
        }

        void Renumber(string brackets, List<IDictionary<string, object>> wanted)
        {
            dynamic doc = word.ActiveDocument;
            var numbers = Numbers();
            if (numbers.Count != wanted.Count) throw new Refused("err.changed");
            if (numbers.Count == 0) return;
            string old = Around(numbers[0].From, numbers[0].End);
            // Backwards, so that the places of those still to come stay true.
            for (int i = numbers.Count - 1; i >= 0; i--)
            {
                var n = numbers[i];
                string prefix = (string)wanted[i]["prefix"], code = (string)wanted[i]["code"];
                if (Regex.Replace(n.Code, @"\s+", " ") != code) n.Field.Code.Text = " " + code + " ";
                int end = (int)n.Field.Result.End + 1, length = end - n.Start;
                string there = TextAt(n.From, n.Start);
                if (there != prefix || (n.Start > n.From && (int)Main(n.From, n.Start).Fields.Count > 0))
                {
                    if (n.Start > n.From) Main(n.From, n.Start).Delete();
                    if (prefix != "") Main(n.From, n.From).InsertBefore(prefix);
                }
                length += prefix.Length;
                int from = n.From + Bracket(n.From, n.From + length, brackets);
                // What was put in at its ends may have changed the bookmark.
                doc.Bookmarks.Add(n.Mark ?? (string)wanted[i]["bookmark"], Main(from, from + length));
            }
            // References had the brackets of the numbers; where the user took them away they stay away.
            var references = new List<dynamic>();
            foreach (dynamic f in doc.Fields)
                if (Regex.IsMatch((string)f.Code.Text ?? "", @"^\s*REF\s+""?Eq_", RegexOptions.IgnoreCase) && !Regex.IsMatch((string)f.Code.Text, @"\\[pnrw]\b", RegexOptions.IgnoreCase)) references.Add(f); // "above" and paragraph numbers are not ours
            foreach (dynamic f in references.OrderByDescending(f => (int)f.Code.Start))
            {
                int start = (int)f.Code.Start - 1, stop = (int)f.Result.End + 1;
                if (old != brackets && Around(start, stop) == old) Bracket(start, stop, brackets);
            }
            foreach (var n in Numbers()) n.Field.Update();
            foreach (dynamic f in doc.Fields)
                if (Regex.IsMatch((string)f.Code.Text ?? "", @"^\s*REF\s", RegexOptions.IgnoreCase)) f.Update();
        }

        /// <summary>The brackets right around a place: "()", "[]", or "" when there is no pair.</summary>
        string Around(int start, int end)
        {
            string open = TextAt(start - 1, start), close = TextAt(end, end + 1);
            return open.Length == 1 && close.Length == 1 && Openers.IndexOf(open) >= 0 && Openers.IndexOf(open) == Closers.IndexOf(close) ? open + close : "";
        }

        /// <summary>Put other brackets around a place.  -> how far the place moved</summary>
        int Bracket(int start, int end, string brackets)
        {
            string there = Around(start, end);
            if (there == brackets) return 0;
            // First the new one, then the old one goes: so a bookmark of the user around both keeps both.
            if (brackets != "") Main(end, end).InsertAfter(brackets.Substring(1));
            if (there != "") Main(end + brackets.Length / 2, end + brackets.Length / 2 + 1).Delete();
            if (brackets != "") Main(start, start).InsertBefore(brackets.Substring(0, 1));
            if (there != "") Main(start - 1, start).Delete();
            return (brackets.Length - there.Length) / 2;
        }

        void SetPoint(string name)
        {
            dynamic doc = word.ActiveDocument, range = word.Selection.Range;
            if ((int)range.StoryType != 1) throw new Refused("err.maintext"); // a footnote, a header ...
            dynamic para = range.Paragraphs[1].Range;
            var old = new List<string>(); // one in a paragraph
            foreach (dynamic b in para.Bookmarks) if (((string)b.Name).StartsWith("EqSet_", StringComparison.Ordinal)) old.Add((string)b.Name);
            foreach (string o in old) doc.Bookmarks[o].Delete();
            doc.Bookmarks.Add(name, Main((int)range.Start, (int)range.Start));
        }

        bool Open(byte[] data)
        {
            string folder = Path.Combine(Path.GetTempPath(), "Berumus"), file = Path.Combine(folder, Guid.NewGuid().ToString("N") + ".docx");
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
