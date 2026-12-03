// Copyright (c) .NET Foundation. All rights reserved.
// Licensed under the MIT License.

import { expect } from 'chai';
import { execFileSync } from 'child_process';
import * as path from 'path';
import { pathToFileURL } from 'url';

const distDir = path.resolve(__dirname, '..', 'dist');
const esmPath = path.join(distDir, 'azure-functions-extensions-base.mjs');
const cjsPath = path.join(distDir, 'azure-functions-extensions-base.js');

describe('ESM build', () => {
    it('exposes named exports and shares factory registrations with the CJS build', () => {
        const script = `
            import { createRequire } from 'module';
            import * as esm from ${JSON.stringify(pathToFileURL(esmPath).href)};
            const cjs = createRequire(import.meta.url)(${JSON.stringify(cjsPath)});
            esm.ResourceFactoryResolver.getInstance().registerResourceFactory('esmType', () => 'fromEsm');
            console.log(JSON.stringify({
                exports: Object.keys(esm).sort(),
                client: cjs.ResourceFactoryResolver.getInstance().createClient('esmType', {}),
            }));
        `;

        const output = execFileSync(process.execPath, ['--input-type=module', '-e', script], { encoding: 'utf8' });

        expect(JSON.parse(output)).to.deep.equal({ exports: ['ResourceFactoryResolver'], client: 'fromEsm' });
    });
});
