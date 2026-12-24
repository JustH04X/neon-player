using System;
using System.Diagnostics;
using System.IO;
using System.Windows.Forms;

class Launcher
{
    [STAThread]
    static void Main()
    {
        string folder = AppDomain.CurrentDomain.BaseDirectory.TrimEnd('\\');
        string electron = Path.Combine(folder, @"node_modules\electron\dist\electron.exe");
        if (!File.Exists(electron))
        {
            MessageBox.Show("Run run.bat once first, then try again.", "Neon Player");
            return;
        }
        ProcessStartInfo start = new ProcessStartInfo(electron, "\"" + folder + "\"");
        start.UseShellExecute = false;
        start.WorkingDirectory = folder;
        Process.Start(start);
    }
}
