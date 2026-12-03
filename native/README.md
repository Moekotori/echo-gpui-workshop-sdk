# Native and audio integration

| Interface | Availability |
| --- | --- |
| [Workshop audio, DSP and output commands](../README.md#播放控制频谱与-dsp) | Released host API for signal paths, audio analysis, EQ and output controls. Use `host.describe` to check each command and the current output state. |
| [Echo Link DSP](../echo-link/README.md#dsp) | Paired players that advertise `dspControl`. |
| [Shared PCM transport header](audio-plugin-pcm.h) and [JSON contract](audio-plugin-pcm.json) | Transport preview for adapter developers. Released ECHO builds report `audioTransport: unavailable`. Live insert scheduling, latency compensation and a VST3 loader are pending. |
| [Shinawase C ABI](shinawase.h) and [Windows example](windows-title.c) | Full-trust modules via a compatible ShinawaseLoader session. The module's `Shinawase_HostBuild_v1` must exactly match the installed host's `nativeBuild` from `--shinawase-probe`. Native object pointers also require the matching host toolchain and dependencies. |

On Windows Steam Zankyo the host integration is enabled in `zankyo-release`. A standalone build can enable `shinawase-loader`. The feature is unavailable in Mac App Store and Microsoft Store builds. The sample uses Windows APIs and can be compiled with MSVC as a DLL, passing the reported `nativeBuild` as the `SHINAWASE_HOST_BUILD` string macro and linking `user32.lib`. Load it from a trusted package in the owning Loader session. Use Workshop APIs for portable declarative UI and Core commands.
