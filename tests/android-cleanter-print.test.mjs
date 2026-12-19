import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
import ts from 'typescript';

const compiled = ts.transpileModule(fs.readFileSync(new URL('../src/services/printers/AndroidCleanterPrinter.ts', import.meta.url), 'utf8'), {
  compilerOptions: { target: ts.ScriptTarget.ES2022, module: ts.ModuleKind.CommonJS },
}).outputText;

test('Android photo is sent as ordered short raster blocks in one Cleanter job', async () => {
  const heights = [];
  const canvas = {
    width: 0,
    height: 0,
    getContext: () => ({ drawImage: (_image, _x, y, _width, height) => {
      assert.equal(y, heights.length * 96);
      assert.equal(height, canvas.height);
      heights.push(height);
    } }),
    toDataURL: () => `data:image/png;base64,CHUNK${heights.length}`,
  };
  class Image {
    naturalWidth = 576;
    naturalHeight = 768;
    set src(value) {
      assert.equal(value, 'data:image/png;base64,PHOTO');
      queueMicrotask(() => this.onload());
    }
  }
  let payload;
  const api = {};
  vm.runInNewContext(compiled, {
    exports: api, Image, AbortController, setTimeout, clearTimeout, console,
    document: { createElement: tag => {
      assert.equal(tag, 'canvas');
      return canvas;
    } },
    fetch: async (_url, request) => {
      payload = JSON.parse(request.body);
      return { status: 200, json: async () => ({ status: 'printed', jobId: 'job-1' }) };
    },
  });

  const result = await new api.AndroidCleanterPrinter().print({
    base64Image: 'PHOTO', sessionRef: 'PBX-1',
    settings: { cleanterBaseUrl: 'http://localhost:9100', paperWidth: 80, feedLines: 1 },
  });
  assert.equal(result.success, true);
  assert.equal(result.needsConfirmation, true);
  assert.deepEqual(heights, Array(8).fill(96));
  assert.equal(payload.content.length, 9);
  assert.deepEqual(payload.content.slice(0, 8).map(block => block.base64),
    Array.from({ length: 8 }, (_, i) => `CHUNK${i + 1}`));
  assert.ok(payload.content.slice(0, 8).every(block => block.dither === false));
  assert.equal(payload.content[8].type, 'feed');
});
