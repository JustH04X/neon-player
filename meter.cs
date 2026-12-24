// Prints how loud Discord or TeamSpeak is right now, ten times a second ("-" if neither has any sound yet).
// It only reads Windows' volume meter for those programs. No audio is recorded or heard.
// Written for the C# that comes with Windows PowerShell, so nothing needs installing.
using System;
using System.Collections.Generic;
using System.Diagnostics;
using System.Globalization;
using System.Runtime.InteropServices;
using System.Threading;

[ComImport, Guid("BCDE0395-E52F-467C-8E3D-C4579291692E")]
class MMDeviceEnumerator { }

[ComImport, Guid("A95664D2-9614-4F35-A746-DE8DB63617E6"), InterfaceType(ComInterfaceType.InterfaceIsIUnknown)]
interface IMMDeviceEnumerator {
    [PreserveSig] int EnumAudioEndpoints(int flow, int state, out IMMDeviceCollection devices);
}
[ComImport, Guid("0BD7A1BE-7A1A-44DB-8397-CC5392387B5E"), InterfaceType(ComInterfaceType.InterfaceIsIUnknown)]
interface IMMDeviceCollection {
    [PreserveSig] int GetCount(out int count);
    [PreserveSig] int Item(int index, out IMMDevice device);
}
[ComImport, Guid("D666063F-1587-4E43-81F1-B948E807363F"), InterfaceType(ComInterfaceType.InterfaceIsIUnknown)]
interface IMMDevice {
    [PreserveSig] int Activate(ref Guid iid, int context, IntPtr args, [MarshalAs(UnmanagedType.IUnknown)] out object result);
}
// The methods that are never called are only there to keep the others in their right places
[ComImport, Guid("77AA99A0-1BD6-484F-8BC7-2C654C9A9B6F"), InterfaceType(ComInterfaceType.InterfaceIsIUnknown)]
interface IAudioSessionManager2 {
    [PreserveSig] int Skip1();
    [PreserveSig] int Skip2();
    [PreserveSig] int GetSessionEnumerator(out IAudioSessionEnumerator sessions);
}
[ComImport, Guid("E2F5BB11-0570-40CA-ACDD-3AA01277DEE8"), InterfaceType(ComInterfaceType.InterfaceIsIUnknown)]
interface IAudioSessionEnumerator {
    [PreserveSig] int GetCount(out int count);
    [PreserveSig] int GetSession(int index, [MarshalAs(UnmanagedType.IUnknown)] out object session);
}
[ComImport, Guid("bfb7ff88-7239-4fc9-8fa2-07c950be9c6d"), InterfaceType(ComInterfaceType.InterfaceIsIUnknown)]
interface IAudioSessionControl2 {
    [PreserveSig] int Skip1();
    [PreserveSig] int Skip2();
    [PreserveSig] int Skip3();
    [PreserveSig] int Skip4();
    [PreserveSig] int Skip5();
    [PreserveSig] int Skip6();
    [PreserveSig] int Skip7();
    [PreserveSig] int Skip8();
    [PreserveSig] int Skip9();
    [PreserveSig] int Skip10();
    [PreserveSig] int Skip11();
    [PreserveSig] int GetProcessId(out uint id);
}
[ComImport, Guid("C02216F6-8C67-4B5B-9D00-D008E73E0064"), InterfaceType(ComInterfaceType.InterfaceIsIUnknown)]
interface IAudioMeterInformation {
    [PreserveSig] int GetPeakValue(out float peak);
}

public static class Meter {
    static bool Wanted(uint id) {
        try {
            string name = Process.GetProcessById((int)id).ProcessName.ToLowerInvariant();
            return name.StartsWith("discord") || name.StartsWith("ts3client") || name.StartsWith("teamspeak");
        } catch (Exception) { return false; }
    }
    // every output device, since voice chat is often on the headset while music is elsewhere
    static List<IAudioMeterInformation> Find() {
        var found = new List<IAudioMeterInformation>();
        var all = (IMMDeviceEnumerator)new MMDeviceEnumerator();
        IMMDeviceCollection devices;
        if (all.EnumAudioEndpoints(0, 1, out devices) != 0) return found;
        int count;
        devices.GetCount(out count);
        for (int d = 0; d < count; d++) {
            IMMDevice device;
            if (devices.Item(d, out device) != 0) continue;
            Guid iid = typeof(IAudioSessionManager2).GUID;
            object manager;
            if (device.Activate(ref iid, 23, IntPtr.Zero, out manager) != 0) continue;
            IAudioSessionEnumerator sessions;
            if (((IAudioSessionManager2)manager).GetSessionEnumerator(out sessions) != 0) continue;
            int n;
            sessions.GetCount(out n);
            for (int i = 0; i < n; i++) {
                object session;
                if (sessions.GetSession(i, out session) != 0) continue;
                uint id;
                ((IAudioSessionControl2)session).GetProcessId(out id);
                if (id != 0 && Wanted(id)) found.Add((IAudioMeterInformation)session);
            }
        }
        return found;
    }
    public static void Run(int owner) {
        var voices = new List<IAudioMeterInformation>();
        for (int tick = 0; ; tick++) {
            if (tick % 20 == 0) {
                // stop if the player has gone
                try { if (Process.GetProcessById(owner).HasExited) return; } catch (ArgumentException) { return; }
                voices = Find();
            }
            float loudest = 0;
            foreach (var voice in voices) {
                float peak;
                if (voice.GetPeakValue(out peak) == 0 && peak > loudest) loudest = peak;
            }
            Console.WriteLine(voices.Count == 0 ? "-" : loudest.ToString("0.0000", CultureInfo.InvariantCulture));
            Console.Out.Flush();
            Thread.Sleep(100);
        }
    }
}
