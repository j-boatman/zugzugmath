# Third-party data

`web/items.json` (built by `tools/merge_items.py`) combines item data from these sources.

- **Blizzard Entertainment**: game data from Blizzard's Game Data API for World of Warcraft: Forever (`tools/items.py`). World of Warcraft and Blizzard are trademarks of Blizzard Entertainment, Inc. This project is not affiliated with or endorsed by Blizzard.
- **ForeverGearDatabase** by Marantle / Rothirr, https://github.com/Marantle/ForeverGearDatabase (`Data/Items.lua`), MIT License.
- **Foreverbot** by the Foreverbot Contributors, https://github.com/ForeverbotDev/Foreverbot (`wow_forever.db`), MIT License.

The two MIT-licensed sources are used under this notice:

```
MIT License

Copyright (c) 2026 Rothirr
Copyright (c) 2026 Foreverbot Contributors

Permission is hereby granted, free of charge, to any person obtaining a copy
of this software and associated documentation files (the "Software"), to deal
in the Software without restriction, including without limitation the rights
to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
copies of the Software, and to permit persons to whom the Software is
furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in all
copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE
SOFTWARE.
```

Each item in `web/items.json` has a `src` field: `b` Blizzard, `m` ForeverGearDatabase, `f` Foreverbot (letters in the order the fields were taken).
