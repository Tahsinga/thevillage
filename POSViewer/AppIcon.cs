namespace POSViewer;

/// <summary>TheVillage icon, for the windows and the notification area.</summary>
internal static class AppIcon
{
    public static readonly Icon Value = Load();

    private static Icon Load()
    {
        using var stream = typeof(AppIcon).Assembly.GetManifestResourceStream("app.ico");
        return stream is null ? SystemIcons.Application : new Icon(stream);
    }
}
