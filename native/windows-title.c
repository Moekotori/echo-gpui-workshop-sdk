/* Full-trust ABI example. Compile with /LD /DSHINAWASE_HOST_BUILD=\"<nativeBuild>\"
 * and link user32.lib. The build ID comes from echo-gpui --shinawase-probe. */
#include "shinawase.h"
#include <windows.h>
#include <string.h>

#ifndef SHINAWASE_HOST_BUILD
#error Define SHINAWASE_HOST_BUILD for the exact running ECHO build.
#endif

static HWND echo_window;
static wchar_t original_title[512];

static BOOL CALLBACK find_echo(HWND window, LPARAM unused) {
    DWORD pid = 0;
    (void)unused;
    GetWindowThreadProcessId(window, &pid);
    if (pid == GetCurrentProcessId() && IsWindowVisible(window)) {
        echo_window = window;
        GetWindowTextW(window, original_title, 512);
        return FALSE;
    }
    return TRUE;
}

__declspec(dllexport) const char *Shinawase_HostBuild_v1(void) {
    return SHINAWASE_HOST_BUILD;
}

__declspec(dllexport) int32_t Shinawase_Entry_v1(ShinawaseContext *context) {
    if (!context || context->abi != 1) return 1;
    if (context->event == 0) {
        EnumWindows(find_echo, 0);
        if (!echo_window) return 2;
        SetWindowTextW(echo_window, L"Shinawase Native - Zankyo");
    } else if (context->event == 2) {
        SetWindowTextW(echo_window, L"Shinawase Native - Live invoke");
    } else if (context->event == 3) {
        if (IsWindow(echo_window)) SetWindowTextW(echo_window, original_title);
        echo_window = NULL;
    }
    return 0;
}
