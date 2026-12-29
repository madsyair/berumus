// Berumus inside Word: a COM add-in with its own tab on the ribbon and a task pane.
using System;
using System.Collections.Generic;
using System.Drawing;
using System.IO;
using System.Reflection;
using System.Runtime.InteropServices;
using System.Windows.Forms;
using Microsoft.Win32;

namespace Berumus
{
    [ComVisible(true), Guid("2EFF51DF-016D-4D8D-9DBB-C50FC0F417F8"), ProgId("Berumus.AddIn"), ClassInterface(ClassInterfaceType.AutoDispatch)]
    public class AddIn : IDTExtensibility2, IRibbonExtensibility, ICustomTaskPaneConsumer
    {
        dynamic word, factory, ribbon;
        Shortcuts keys;
        DoubleClick clicks;
        /// <summary>Word has a window per document, and a task pane belongs to one window.</summary>
        readonly Dictionary<int, dynamic> panes = new Dictionary<int, dynamic>();

        static AddIn()
        {
            Log.Write("loaded by " + System.Diagnostics.Process.GetCurrentProcess().ProcessName);
            // The WebView2 libraries stand beside this file, not beside WINWORD.EXE.
            AppDomain.CurrentDomain.AssemblyResolve += (s, e) =>
            {
                var name = new AssemblyName(e.Name).Name;
                if (!name.StartsWith("Microsoft.Web.WebView2", StringComparison.Ordinal) && name != "Berumus.AddIn") return null;
                string file = Path.Combine(Log.Home, name + ".dll");
                return File.Exists(file) ? Assembly.LoadFrom(file) : null;
            };
        }

        // ------------------------------------------------------------ start and end

        public void OnConnection(object application, int mode, object addIn, ref Array custom)
        {
            word = application;
            Log.Try("note", () =>
            {
                // For Berumus.exe, which looks whether Word has started the add-in.
                using (var k = Registry.CurrentUser.CreateSubKey(@"Software\Berumus")) k.SetValue("RunsIn", System.Diagnostics.Process.GetCurrentProcess().Id, RegistryValueKind.DWord);
            });
            Log.Try("connect", () => Log.Write("started in Word " + word.Version + " " + RuntimeInformation.ProcessArchitecture));
            Log.Try("shortcuts", () => keys = new Shortcuts(application, Press));
            Log.Try("double click", () => clicks = new DoubleClick(application, () => Press("load")));
        }

        public void OnDisconnection(int mode, ref Array custom)
        {
            if (keys != null) keys.Dispose();
            keys = null;
            if (clicks != null) clicks.Dispose();
            clicks = null;
            panes.Clear();
            ribbon = factory = word = null;
            GC.Collect();
            GC.WaitForPendingFinalizers();
        }

        public void OnAddInsUpdate(ref Array custom) { }
        public void OnStartupComplete(ref Array custom) { }
        public void OnBeginShutdown(ref Array custom) { }
        public void CTPFactoryAvailable(object factory) { this.factory = factory; }

        // ------------------------------------------------------------ ribbon

        public string GetCustomUI(string id) { return Ribbon(); }

        internal static string Ribbon()
        {
            using (var s = typeof(AddIn).Assembly.GetManifestResourceStream("Ribbon.xml"))
            using (var r = new StreamReader(s)) return r.ReadToEnd();
        }

        public void OnRibbon(object ui) { ribbon = ui; }
        public string GetLabel(object control) { return Texts.Get(((dynamic)control).Id, 0); }
        public string GetTip(object control)
        {
            string id = ((dynamic)control).Id;
            return Texts.Get(id, 1) + "\n" + Shortcuts.Shown(id);
        }

        public object GetImage(object control)
        {
            string name = ((dynamic)control).Id;
            using (var s = typeof(AddIn).Assembly.GetManifestResourceStream(name + ".png"))
                return s == null ? null : Pictures.ToOffice(new Bitmap(s));
        }

        public void OnButton(object control) { Press((string)((dynamic)control).Id); }

        void Press(string id)
        {
            try { ShowPane().Run(id); }
            catch (Exception e)
            {
                Log.Write(e.ToString());
                MessageBox.Show(Texts.Get("failed", 0) + "\n\n" + e.Message, "Berumus", MessageBoxButtons.OK, MessageBoxIcon.Warning);
            }
        }

        // ------------------------------------------------------------ task pane

        Pane ShowPane()
        {
            if (word.Documents.Count == 0) word.Documents.Add();
            dynamic window = word.ActiveWindow;
            int key = window.Hwnd;
            dynamic pane;
            if (panes.TryGetValue(key, out pane))
            {
                try { pane.Visible = true; return (Pane)pane.ContentControl; }
                catch (COMException) { panes.Remove(key); } // its window was closed and the number used again
                catch (InvalidComObjectException) { panes.Remove(key); }
            }
            pane = factory.CreateCTP("Berumus.Pane", "Berumus", window);
            var control = (Pane)pane.ContentControl;
            control.Start(new WordDocument(word), Relabel);
            pane.Width = 420;
            pane.Visible = true;
            panes[key] = pane;
            return control;
        }

        /// <summary>The language was changed in the pane.</summary>
        void Relabel(string language)
        {
            if (Texts.Language == language) return;
            Texts.Language = language;
            if (ribbon != null) ribbon.Invalidate();
        }

        class Pictures : AxHost
        {
            Pictures() : base("59EE46BA-677D-4d20-BF10-8D8067CB8B33") { }
            public static object ToOffice(Image i) { return GetIPictureDispFromPicture(i); }
        }
    }

    /// <summary>A short file for finding out why something does not work.</summary>
    static class Log
    {
        public static readonly string Home = Path.GetDirectoryName(typeof(Log).Assembly.Location);
        public static readonly string Data = Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData), "Berumus");

        public static void Write(string text)
        {
            try
            {
                Directory.CreateDirectory(Data);
                string file = Path.Combine(Data, "log.txt");
                if (File.Exists(file) && new FileInfo(file).Length > 200000) File.Delete(file);
                File.AppendAllText(file, DateTime.Now.ToString("s") + " " + text + Environment.NewLine);
            }
            catch (IOException) { }
            catch (UnauthorizedAccessException) { }
        }

        public static void Try(string what, Action job)
        {
            try { job(); }
            catch (Exception e) { Write(what + ": " + e); }
        }
    }

    static class Texts
    {
        const string Key = @"Software\Berumus";
        static string language;

        public static string Language
        {
            get
            {
                if (language == null)
                    using (var k = Registry.CurrentUser.OpenSubKey(Key)) language = (k == null ? null : k.GetValue("Language") as string) ?? "en";
                return language;
            }
            set
            {
                language = value;
                using (var k = Registry.CurrentUser.CreateSubKey(Key)) k.SetValue("Language", value);
            }
        }

        /// <summary>part: 0 the label, 1 the explanation.</summary>
        public static string Get(string id, int part)
        {
            string[] t;
            return All.TryGetValue(id, out t) ? t[(Language == "id" ? 2 : 0) + part] : id;
        }

        static readonly Dictionary<string, string[]> All = new Dictionary<string, string[]>
        {
            { "GroupEquation", new[] { "Equation", "", "Persamaan", "" } },
            { "GroupNumbers", new[] { "Numbers", "", "Nomor", "" } },
            { "GroupDocument", new[] { "Document", "", "Dokumen", "" } },
            { "new", new[] { "New equation", "Open the editor with an empty equation.", "Persamaan baru", "Membuka editor dengan persamaan kosong." } },
            { "load", new[] { "Edit equation", "Open the selected Word equation or equation object in the editor.", "Ubah persamaan", "Membuka persamaan Word atau objek persamaan yang dipilih di editor." } },
            { "toggle", new[] { "LaTeX / equation", "Turn LaTeX at the cursor or in the selection into equations, or the selected equation into LaTeX.", "LaTeX / persamaan", "Mengubah LaTeX di kursor atau di bagian yang dipilih menjadi persamaan, atau sebaliknya." } },
            { "fromlatex", new[] { "All LaTeX to equations", "Turn all LaTeX in this document, or in the selection, back into equations.", "Semua LaTeX ke persamaan", "Mengembalikan semua LaTeX di dokumen ini, atau di bagian yang dipilih, menjadi persamaan." } },
            { "number", new[] { "Refer to equation", "Choose a numbered equation and insert a reference to it at the cursor.", "Rujuk persamaan", "Memilih persamaan bernomor dan menyisipkan rujukannya di posisi kursor." } },
            { "numbering", new[] { "Number format", "Number through the text, by chapter or by section, and set chapter numbers.", "Atur penomoran", "Nomor berlanjut, per bab, atau per subbab, serta pengaturan nomor bab." } },
            { "renew", new[] { "Update numbers", "Count the equations again and update the references.", "Perbarui nomor", "Menghitung ulang nomor persamaan dan memperbarui rujukannya." } },
            { "previous", new[] { "Previous equation", "Go to the equation before the cursor.", "Persamaan sebelumnya", "Pergi ke persamaan sebelum kursor." } },
            { "following", new[] { "Next equation", "Go to the equation after the cursor.", "Persamaan berikutnya", "Pergi ke persamaan setelah kursor." } },
            { "convert", new[] { "Convert document", "Convert all equations of a document between Word equations, equation objects and LaTeX, also to [tex]…[/tex].", "Konversi dokumen", "Mengonversi semua persamaan antara persamaan Word, objek persamaan, dan LaTeX, juga ke [tex]…[/tex]." } },
            { "settings", new[] { "Settings", "Font, size and colour.", "Setelan", "Huruf, ukuran, dan warna." } },
            { "about", new[] { "About Berumus", "Version, download address and licence.", "Tentang Berumus", "Versi, alamat unduhan, dan lisensi." } },
            { "failed", new[] { "Berumus could not do this.", "", "Berumus tidak bisa melakukan ini.", "" } },
            { "runtime", new[] { "The editor needs the free Microsoft Edge WebView2 Runtime. Install it, then choose the button again.", "Download from Microsoft",
                "Editor membutuhkan Microsoft Edge WebView2 Runtime yang gratis. Pasang dahulu, lalu tekan lagi tombolnya.", "Unduh dari Microsoft" } },
        };
    }
}
