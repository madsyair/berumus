// The task pane: a browser control that shows the pages in the web folder and hands their wishes to the document.
// The pages are read from the disk; there is no server and nothing goes over the network.
using System;
using System.Collections.Generic;
using System.Diagnostics;
using System.Drawing;
using System.IO;
using System.Runtime.InteropServices;
using System.Threading;
using System.Web.Script.Serialization;
using System.Windows.Forms;
using Microsoft.Web.WebView2.Core;
using Microsoft.Web.WebView2.WinForms;

namespace Berumus
{
    [ComVisible(true), Guid("D15664A1-2C24-40A9-9704-24962A4D9C64"), ProgId("Berumus.Pane"), ClassInterface(ClassInterfaceType.AutoDispatch)]
    public class Pane : UserControl
    {
        // A name that never exists on the internet (RFC 2606).  It is from the time when this program was called FormulaInk:
        // the browser engine keeps favourites and settings under this name, so another one would lose them.
        const string Address = "formulaink.example";
        const string Site = "https://github.com/madsyair/berumus";
        const string RuntimePage = "https://go.microsoft.com/fwlink/p/?LinkId=2124703";
        readonly JavaScriptSerializer json = new JavaScriptSerializer { MaxJsonLength = int.MaxValue, RecursionLimit = 100 };
        readonly Queue<string> waiting = new Queue<string>();
        WordDocument document;
        Action<string> language;
        WebView2 view;
        bool ready;

        public Pane()
        {
            BackColor = Color.White;
            Dock = DockStyle.Fill;
        }

        [ComVisible(false)]
        public void Start(WordDocument document, Action<string> language)
        {
            this.document = document;
            this.language = language;
        }

        /// <summary>A button of the ribbon was pressed.</summary>
        [ComVisible(false)]
        public void Run(string command)
        {
            waiting.Enqueue(command);
            if (ready) Send();
            else if (view == null) Open();
        }

        void Send()
        {
            while (waiting.Count > 0) Post(new Dictionary<string, object> { { "command", waiting.Dequeue() } });
            view.Focus();
        }

        async void Open()
        {
            try
            {
                // Without this the rest would go on in another thread than Word's.
                if (!(SynchronizationContext.Current is WindowsFormsSynchronizationContext))
                    SynchronizationContext.SetSynchronizationContext(new WindowsFormsSynchronizationContext());
                Controls.Clear();
                view = new WebView2 { Dock = DockStyle.Fill };
                Controls.Add(view);
                FindLoader();
                var environment = await CoreWebView2Environment.CreateAsync(null, Path.Combine(Log.Data, "WebView2"));
                await view.EnsureCoreWebView2Async(environment);
                var core = view.CoreWebView2;
                core.Settings.AreBrowserAcceleratorKeysEnabled = false; // F5 or Ctrl+P would act on the pane
                core.Settings.IsStatusBarEnabled = false;
                core.Settings.IsZoomControlEnabled = false;
                core.Settings.AreDevToolsEnabled = false;
                core.Settings.AreHostObjectsAllowed = false;
                core.SetVirtualHostNameToFolderMapping(Address, Path.Combine(Log.Home, "web"), CoreWebView2HostResourceAccessKind.DenyCors);
                core.NavigationStarting += (s, e) => { if (!Ours(e.Uri)) e.Cancel = true; };
                core.FrameNavigationStarting += (s, e) => e.Cancel = true; // the pages have no frames
                core.NewWindowRequested += (s, e) =>
                {
                    e.Handled = true;
                    if (e.Uri == Site || e.Uri.StartsWith(Site + "/", StringComparison.Ordinal)) Process.Start(e.Uri); // in the browser
                };
                core.WebMessageReceived += (s, e) =>
                {
                    if (!Ours(e.Source)) return;
                    string text = e.TryGetWebMessageAsString();
                    BeginInvoke(new Action(() => Receive(text))); // Word may show a window; not inside the browser's event
                };
                core.ProcessFailed += (s, e) => { Log.Write("browser: " + e.ProcessFailedKind); ready = false; };
                core.Navigate("https://" + Address + "/index.html");
            }
            catch (WebView2RuntimeNotFoundException) { Apologise(Texts.Get("runtime", 0), Texts.Get("runtime", 1)); }
            catch (Exception e)
            {
                Log.Write(e.ToString());
                Apologise(Texts.Get("failed", 0) + " " + e.Message, null);
            }
        }

        /// <summary>Tells WebView2 where its loader is.  Word has a pane per window, all in one process, and WebView2 refuses
        /// to be told again once the first pane has loaded it; the loader is there then, which is all that is needed.</summary>
        static void FindLoader()
        {
            string cpu = RuntimeInformation.ProcessArchitecture == Architecture.Arm64 ? "arm64" : Environment.Is64BitProcess ? "x64" : "x86";
            try { CoreWebView2Environment.SetLoaderDllFolderPath(Path.Combine(Log.Home, "runtimes", "win-" + cpu, "native")); }
            catch (InvalidOperationException) { }
        }

        static bool Ours(string address) { return address.StartsWith("https://" + Address + "/", StringComparison.Ordinal); }

        void Apologise(string text, string link)
        {
            view = null;
            waiting.Clear();
            Controls.Clear();
            var label = new LinkLabel { Dock = DockStyle.Fill, Padding = new Padding(16), Font = new Font("Segoe UI", 10), LinkArea = new LinkArea(0, 0) };
            label.Text = link == null ? text : text + "\n\n" + link;
            if (link != null)
            {
                label.Links.Add(text.Length + 2, link.Length);
                label.LinkClicked += (s, e) => Process.Start(RuntimePage);
            }
            Controls.Add(label);
        }

        // ------------------------------------------------------------ messages: { id, op, ... } -> { id, result } or { id, error }

        void Post(object message) { view.CoreWebView2.PostWebMessageAsJson(json.Serialize(message)); }

        void Receive(string text)
        {
            var q = json.Deserialize<Dictionary<string, object>>(text);
            var answer = new Dictionary<string, object> { { "id", q["id"] } };
            string op = (string)q["op"];
            try
            {
                if (op == "ready") { ready = true; Send(); }
                else if (op == "language") language((string)q["value"]);
                else answer["result"] = document.Do(op, q);
            }
            catch (WordDocument.Refused e) { answer["key"] = e.Message; }
            catch (Exception e)
            {
                Log.Write(op + ": " + e);
                answer["error"] = e.Message;
            }
            Post(answer);
        }
    }
}
