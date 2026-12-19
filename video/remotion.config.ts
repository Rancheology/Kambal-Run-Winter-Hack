import {Config} from "@remotion/cli/config";

Config.setPublicDir("clips"); // clips/meta.json + <name>.webm, see staticFile()
Config.setMuted(true); // no audio track at all: the voiceover is recorded separately
Config.setVideoImageFormat("jpeg");
