// Keys for the buttons of the tab: Ctrl+Alt+Shift with the letter that is the button's KeyTip in Ribbon.xml.
// Word offers a COM add-in no keys of its own, so this looks at the keys of Word's own thread, and only while the cursor
// is in the text of a document.  It reads nothing else and keeps nothing.
using System;
using System.Collections.Generic;
using System.Runtime.InteropServices;
using System.Text;
using System.Windows.Forms;
using System.Xml.Linq;

namespace Berumus
{
    sealed class Shortcuts : IDisposable
    {
        const int WH_KEYBOARD = 2, HC_ACTION = 0, Control = 0x11, Shift = 0x10, Alt = 0x12, RightAlt = 0xA5, LeftWindows = 0x5B, RightWindows = 0x5C;
        const int WordControl = 512, WordAlt = 1024, WordShift = 256;
        const string Text = "_WwG"; // the window class of a document's text in Word

        delegate IntPtr HookProc(int code, IntPtr key, IntPtr more);
        [DllImport("user32.dll", SetLastError = true)] static extern IntPtr SetWindowsHookEx(int kind, HookProc proc, IntPtr module, uint thread);
        [DllImport("user32.dll")] static extern bool UnhookWindowsHookEx(IntPtr hook);
        [DllImport("user32.dll")] static extern IntPtr CallNextHookEx(IntPtr hook, int code, IntPtr key, IntPtr more);
        [DllImport("user32.dll")] static extern short GetKeyState(int key);
        [DllImport("user32.dll")] static extern IntPtr GetFocus();
        [DllImport("user32.dll", CharSet = CharSet.Unicode)] static extern int GetClassName(IntPtr window, StringBuilder name, int size);
        [DllImport("kernel32.dll")] static extern uint GetCurrentThreadId();

        /// <summary>button -> letter</summary>
        public static readonly Dictionary<string, char> Letters = new Dictionary<string, char>();

        static Shortcuts()
        {
            foreach (var button in XDocument.Parse(AddIn.Ribbon()).Descendants())
                if (button.Name.LocalName == "button") Letters[(string)button.Attribute("id")] = ((string)button.Attribute("keytip"))[0];
        }

        public static string Shown(string id)
        {
            char letter;
            return Letters.TryGetValue(id, out letter) ? "Ctrl+Alt+Shift+" + letter : "";
        }

        readonly HookProc proc; // kept, or the garbage collector takes it away from Windows
        readonly dynamic word;
        readonly Action<string> run;
        readonly System.Windows.Forms.Control later = new System.Windows.Forms.Control();
        IntPtr hook;

        public Shortcuts(object word, Action<string> run)
        {
            this.word = word;
            this.run = run;
            proc = OnKey;
            later.CreateControl();
            if (later.Handle == IntPtr.Zero) return;
            hook = SetWindowsHookEx(WH_KEYBOARD, proc, IntPtr.Zero, GetCurrentThreadId());
            if (hook == IntPtr.Zero) Log.Write("no shortcuts: " + Marshal.GetLastWin32Error());
        }

        public void Dispose()
        {
            if (hook != IntPtr.Zero) UnhookWindowsHookEx(hook);
            hook = IntPtr.Zero;
            later.Dispose();
        }

        IntPtr OnKey(int code, IntPtr key, IntPtr more)
        {
            try
            {
                long how = more.ToInt64();
                bool up = (how >> 31 & 1) == 1, again = (how >> 30 & 1) == 1;
                if (code == HC_ACTION && !up)
                {
                    string button = Find((int)key);
                    if (button != null)
                    {
                        if (!again) later.BeginInvoke(new Action(() => run(button))); // not inside the hook
                        return new IntPtr(1);
                    }
                }
            }
            catch (Exception e) { Log.Write("shortcut: " + e); }
            return CallNextHookEx(hook, code, key, more);
        }

        static bool Down(int key) { return GetKeyState(key) < 0; }

        string Find(int key)
        {
            // AltGr is Ctrl with the right Alt, and writes letters on many keyboards.
            if (key < 'A' || key > 'Z' || !Down(Control) || !Down(Alt) || !Down(Shift) || Down(RightAlt) || Down(LeftWindows) || Down(RightWindows)) return null;
            foreach (var pair in Letters)
            {
                if (pair.Value != key) continue;
                var name = new StringBuilder(32);
                GetClassName(GetFocus(), name, name.Capacity);
                return name.ToString() == Text && !Taken(key) ? pair.Key : null;
            }
            return null;
        }

        /// <summary>Do Word, a template such as MathType's, or the user already use these keys?  Then they keep them.</summary>
        bool Taken(int key)
        {
            try { return (int)word.FindKey(WordControl + WordAlt + WordShift + key).KeyCategory > 0; }
            catch (Exception e)
            {
                Log.Write("keys of Word: " + e.Message);
                return false;
            }
        }
    }
}
