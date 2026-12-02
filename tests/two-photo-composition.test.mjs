import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
import ts from 'typescript';

const compile = path => ts.transpileModule(fs.readFileSync(new URL(path, import.meta.url), 'utf8'), {
  compilerOptions: { target: ts.ScriptTarget.ES2022, module: ts.ModuleKind.CommonJS },
}).outputText;

test('two uncropped square captures fit the same paper length as one photo', async () => {
  const layoutExports = {};
  vm.runInNewContext(compile('../src/services/frameLayout.ts'), { exports: layoutExports });
  const draws = [];
  let closed = 0;
  const canvas = {
    width: 0, height: 0,
    getContext: () => ({ fillRect() {}, translate() {}, scale() {}, drawImage: (...args) => draws.push(args) }),
    toBlob: callback => callback(new Blob(['combined'], { type: 'image/jpeg' })),
  };
  const cameraExports = {};
  vm.runInNewContext(compile('../src/services/camera.ts'), {
    exports: cameraExports,
    require: () => layoutExports,
    Blob,
    createImageBitmap: async () => ({ width: 1080, height: 1080, close: () => { closed++; } }),
    document: { createElement: () => canvas },
  });
  const result = await cameraExports.combineTwoPhotos(new Blob(['first']), new Blob(['second']));
  assert.equal(result.type, 'image/jpeg');
  assert.deepEqual([canvas.width, canvas.height], [1080, 1440]);
  assert.deepEqual(Array.from(draws[0].slice(1)), [240, 0, 600, 600]);
  assert.deepEqual(Array.from(draws[1].slice(1)), [240, 600, 600, 600]);
  assert.equal(closed, 2);

  const crop = await cameraExports.captureSquarePhoto({ videoWidth: 1080, videoHeight: 1920 });
  assert.equal(crop.type, 'image/jpeg');
  assert.deepEqual([canvas.width, canvas.height], [1080, 1080]);
  assert.deepEqual(Array.from(draws[2].slice(1)), [0, 420, 1080, 1080, 0, 0, 1080, 1080]);
});
