# Ocarinafyer

I made the ocarinafyer because I needed tabs for my ocarina, and honestly, it felt like nothing like it existed. You give it a song file and it turns the song into tabs, with a fingering picture over every note.

**Try it here:** https://spacewize.github.io/Ocarinafy/

## How it works

Choose an MP3 or WAV, paste the words if you want them under the notes, and press **Make my chart**. It can pull the singing out of a whole band, or listen to one instrument on its own.

The first draft won't be perfect, especially with singing. You can click any note to fix it, shift the whole song until it fits your ocarina, and save it to your Songbook for later.

It's made for a 12-hole alto C ocarina. Your song never leaves your device, because your browser does all the work. The first time you use the singing part it has to load about 30 MB, so it takes a bit longer.

## Run it yourself

There's nothing to build. Download the files, open a terminal in the folder, run this, and go to http://localhost:8000.

```
python3 -m http.server
```

## Credits

The hard listening parts come from other people's open source work:

- [Basic Pitch](https://github.com/spotify/basic-pitch-ts) by Spotify hears the notes.
- [Spleeter](https://github.com/deezer/spleeter) by Deezer finds the singing, using the ONNX version from [sherpa-onnx](https://github.com/k2-fsa/sherpa-onnx). Their paper is Hennequin et al., [Spleeter: a fast and efficient music source separation tool with pre-trained models](https://doi.org/10.21105/joss.02154), 2020.
- [TensorFlow.js](https://github.com/tensorflow/tfjs) by Google and [ONNX Runtime](https://github.com/microsoft/onnxruntime) by Microsoft run them in the browser.

## Licence

My code is under the [MIT licence](LICENSE), so you can use it and change it as long as you keep the licence with it. The parts above keep their own licences, and they're all in [THIRD-PARTY-LICENSES.txt](THIRD-PARTY-LICENSES.txt).
