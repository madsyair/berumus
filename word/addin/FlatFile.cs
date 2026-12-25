// Word's one-file XML of a document -> a .docx file.
using System;
using System.IO;
using System.IO.Compression;
using System.Linq;
using System.Text;
using System.Xml;
using System.Xml.Linq;

namespace FormulaInk
{
    public static class FlatFile
    {
        static readonly XNamespace Pkg = "http://schemas.microsoft.com/office/2006/xmlPackage";
        static readonly XNamespace Types = "http://schemas.openxmlformats.org/package/2006/content-types";

        public static byte[] ToDocx(string flat)
        {
            var parts = XDocument.Parse(flat, LoadOptions.PreserveWhitespace).Root.Elements(Pkg + "part").ToList();
            var types = new XElement(Types + "Types",
                new XElement(Types + "Default", new XAttribute("Extension", "rels"), new XAttribute("ContentType", "application/vnd.openxmlformats-package.relationships+xml")),
                new XElement(Types + "Default", new XAttribute("Extension", "xml"), new XAttribute("ContentType", "application/xml")));
            var stream = new MemoryStream();
            using (var zip = new ZipArchive(stream, ZipArchiveMode.Create, true))
            {
                foreach (var p in parts)
                {
                    string name = (string)p.Attribute(Pkg + "name");
                    if (!name.EndsWith(".rels", StringComparison.OrdinalIgnoreCase))
                        types.Add(new XElement(Types + "Override", new XAttribute("PartName", name), new XAttribute("ContentType", (string)p.Attribute(Pkg + "contentType"))));
                    using (var s = zip.CreateEntry(name.TrimStart('/')).Open())
                    {
                        var xml = p.Element(Pkg + "xmlData");
                        if (xml != null) Write(s, xml.Elements().First());
                        else
                        {
                            var data = Convert.FromBase64String(p.Element(Pkg + "binaryData").Value);
                            s.Write(data, 0, data.Length);
                        }
                    }
                }
                using (var s = zip.CreateEntry("[Content_Types].xml").Open()) Write(s, types);
            }
            return stream.ToArray();
        }

        static void Write(Stream s, XElement e)
        {
            using (var w = XmlWriter.Create(s, new XmlWriterSettings { Encoding = new UTF8Encoding(false), NewLineHandling = NewLineHandling.Entitize }))
            {
                w.WriteStartDocument(true);
                e.WriteTo(w); // in its place, so that prefixes declared further up stay
            }
        }
    }
}
