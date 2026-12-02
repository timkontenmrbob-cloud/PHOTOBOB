import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
import ts from 'typescript';

const source = fs.readFileSync(new URL('../src/services/camera.ts', import.meta.url), 'utf8');
const compiled = ts.transpileModule(source, {
  compilerOptions: { target: ts.ScriptTarget.ES2022, module: ts.ModuleKind.CommonJS },
}).outputText;

test('two square captures fill the top and bottom of one square photo', async () => {
  const draws = [];
  let closed = 0;
  const exports = {};
  vm.runInNewContext(compiled, {
    exports,
    Blob,
    createImageBitmap: async () => ({ width: 1080, height: 1080, close: () => { closed++; } }),
    document: {
      createElement: () => ({
        width: 0,
        height: 0,
        getContext: () => ({ drawImage: (...args) => draws.push(args) }),
        toBlob: callback => callback(new Blob(['combined'], { type: 'image/jpeg' })),
      }),
    },
  });

  const combined = await exports.combineTwoPhotos(new Blob(['first']), new Blob(['second']));
  assert.equal(combined.type, 'image/jpeg');
  assert.equal(draws.length, 2);
  assert.deepEqual(Array.from(draws[0].slice(1)), [0, 270, 1080, 540, 0, 0, 1080, 540]);
  assert.deepEqual(Array.from(draws[1].slice(1)), [0, 270, 1080, 540, 0, 540, 1080, 540]);
  assert.equal(closed, 2);
});
