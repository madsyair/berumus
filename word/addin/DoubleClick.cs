// A double click on an equation object opens it in Berumus when the program that made it, such as MathType, is not on
// this computer.  Word would only offer to convert the equation, or say that it cannot open it.  With MathType
// installed nothing changes: MathType opens.
using System;
using System.IO;
using System.Runtime.InteropServices;
using System.Runtime.InteropServices.ComTypes;
using System.Text;
using System.Text.RegularExpressions;
using Microsoft.Win32;

namespace Berumus
{
    /// <summary>The one event of Word's ApplicationEvents4 that is wanted here.</summary>
    [ComVisible(true), Guid("00020A01-0000-0000-C000-000000000046"), InterfaceType(ComInterfaceType.InterfaceIsIDispatch)]
    public interface IWordEvents
    {
        [DispId(14)] void WindowBeforeDoubleClick([In, MarshalAs(UnmanagedType.IDispatch)] object selection, [In, Out] ref bool cancel);
    }

    [ComVisible(true), ClassInterface(ClassInterfaceType.None)]
    public sealed class DoubleClick : IWordEvents, IDisposable
    {
        const int WH_MOUSE = 7, HC_ACTION = 0, WM_LBUTTONDBLCLK = 0x203, SelectedInlineShape = 7, EmbeddedObject = 1;
        const string Text = "_WwG"; // the window class of a document's text in Word

        delegate IntPtr HookProc(int code, IntPtr what, IntPtr more);
        [StructLayout(LayoutKind.Sequential)] struct Mouse { public int X, Y; public IntPtr Window; public uint Hit; public IntPtr More; }
        [DllImport("user32.dll", SetLastError = true)] static extern IntPtr SetWindowsHookEx(int kind, HookProc proc, IntPtr module, uint thread);
        [DllImport("user32.dll")] static extern bool UnhookWindowsHookEx(IntPtr hook);
        [DllImport("user32.dll")] static extern IntPtr CallNextHookEx(IntPtr hook, int code, IntPtr what, IntPtr more);
        [DllImport("user32.dll", CharSet = CharSet.Unicode)] static extern int GetClassName(IntPtr window, StringBuilder name, int size);
        [DllImport("kernel32.dll")] static extern uint GetCurrentThreadId();

        readonly dynamic word;
        readonly Action open;
        readonly System.Windows.Forms.Control later = new System.Windows.Forms.Control();
        HookProc proc; // kept, or the garbage collector takes it away from Windows
        IntPtr hook;
        IConnectionPoint events;
        int cookie;

        public DoubleClick(object word, Action open)
        {
            this.word = word;
            this.open = open;
            later.CreateControl();
            // Word's own event; and the mouse, because Word does not promise the event for a click on an object.
            // Whichever comes first keeps the click from Word, so the other one never sees it.
            Log.Try("double click, event", () =>
            {
                Guid id = typeof(IWordEvents).GUID;
                ((IConnectionPointContainer)word).FindConnectionPoint(ref id, out events);
                events.Advise(this, out cookie);
            });
            Log.Try("double click, mouse", () =>
            {
                proc = OnMouse;
                hook = SetWindowsHookEx(WH_MOUSE, proc, IntPtr.Zero, GetCurrentThreadId());
                if (hook == IntPtr.Zero) Log.Write("no mouse: " + Marshal.GetLastWin32Error());
            });
        }

        public void Dispose()
        {
            if (hook != IntPtr.Zero) UnhookWindowsHookEx(hook);
            hook = IntPtr.Zero;
            if (events != null && cookie != 0) Log.Try("double click, end", () => events.Unadvise(cookie));
            events = null;
            cookie = 0;
            later.Dispose();
        }

        public void WindowBeforeDoubleClick(object selection, ref bool cancel)
        {
            if (!cancel && Take()) cancel = true;
        }

        IntPtr OnMouse(int code, IntPtr what, IntPtr more)
        {
            if (code == HC_ACTION && what.ToInt64() == WM_LBUTTONDBLCLK)
            {
                var name = new StringBuilder(32);
                GetClassName(((Mouse)Marshal.PtrToStructure(more, typeof(Mouse))).Window, name, name.Capacity);
                if (name.ToString() == Text && Take()) return new IntPtr(1);
            }
            return CallNextHookEx(hook, code, what, more);
        }

        /// <summary>Opens the equation that the first click has selected.  False: this double click is Word's.</summary>
        bool Take()
        {
            try
            {
                dynamic selection = word.Selection;
                if ((int)selection.Type != SelectedInlineShape || (int)selection.InlineShapes.Count != 1) return false;
                dynamic shape = selection.InlineShapes[1];
                if ((int)shape.Type != EmbeddedObject) return false;
                string kind = Kind(shape);
                if (!IsEquation(kind) || HasProgram(kind)) return false;
                later.BeginInvoke(open); // not inside Word's event
                return true;
            }
            catch (Exception e)
            {
                Log.Write("double click: " + e);
                return false;
            }
        }

        static string Kind(dynamic shape)
        {
            string kind = null;
            try { kind = (string)shape.OLEFormat.ProgID; }
            catch (COMException) { } // Word may not want to speak about an object without its program; the document tells it too
            return string.IsNullOrEmpty(kind) ? Regex.Match((string)shape.Range.WordOpenXML, "ProgID=\"([^\"]*)\"").Groups[1].Value : kind;
        }

        internal static bool IsEquation(string kind) { return Regex.IsMatch(kind, "^(Equation|MathType)", RegexOptions.IgnoreCase); }

        /// <summary>Is there a program on this computer that opens objects of this kind?  An entry whose file is gone does not count.</summary>
        internal static bool HasProgram(string kind)
        {
            foreach (var view in new[] { RegistryView.Registry64, RegistryView.Registry32 }) // MathType is a 32-bit program
                using (var root = RegistryKey.OpenBaseKey(RegistryHive.ClassesRoot, view))
                {
                    string id = Value(root, kind + @"\CLSID");
                    // MathType takes over the objects of the old Equation Editor in this way.
                    if (id != null) id = Value(root, @"CLSID\" + id + @"\TreatAs") ?? id;
                    if (id != null && Exists(Value(root, @"CLSID\" + id + @"\LocalServer32"))) return true;
                }
            return false;
        }

        static string Value(RegistryKey root, string path)
        {
            using (var k = root.OpenSubKey(path)) return k == null ? null : k.GetValue(null) as string;
        }

        /// <summary>A command line, with or without quotes and options.</summary>
        internal static bool Exists(string command)
        {
            if (string.IsNullOrWhiteSpace(command)) return false;
            command = Environment.ExpandEnvironmentVariables(command).Trim();
            if (command[0] == '"') return File.Exists(command.Substring(1).Split('"')[0]);
            if (File.Exists(command)) return true;
            var program = Regex.Match(command, @"^.*?\.exe(?=\s|$)", RegexOptions.IgnoreCase);
            return program.Success && File.Exists(program.Value);
        }
    }
}
