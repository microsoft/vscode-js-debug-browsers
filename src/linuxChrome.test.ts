/*---------------------------------------------------------
 * Copyright (C) Microsoft Corporation. All rights reserved.
 *--------------------------------------------------------*/

import { expect } from 'chai';
import { SinonStub, stub } from 'sinon';
import { Quality } from '.';
import { LinuxChromeBrowserFinder } from './linuxChrome';

// esModuleInterop makes `import * as` a copy, which sinon can't stub usefully.
// eslint-disable-next-line @typescript-eslint/no-var-requires
const childProcess = require('child_process');

describe('linux: chrome', () => {
  let execSyncStub: SinonStub;
  let execFileSyncStub: SinonStub;

  beforeEach(() => {
    execSyncStub = stub(childProcess, 'execSync').returns(Buffer.from(''));
    execFileSyncStub = stub(childProcess, 'execFileSync').throws(new Error('not found'));
  });

  afterEach(() => {
    execSyncStub.restore();
    execFileSyncStub.restore();
  });

  const test = (pathsThatExist: string[]) => {
    const fs = {
      access: (path: string) => {
        if (!pathsThatExist.includes(path)) {
          throw new Error('no access here!');
        }
      },
    };

    return new LinuxChromeBrowserFinder({}, fs as any).findAll();
  };

  it('does not return inherited enumerable Promise properties as installations', async () => {
    (Promise.prototype as any).bogus = () => undefined;
    try {
      expect(await test(['/usr/bin'])).to.be.empty;
    } finally {
      delete (Promise.prototype as any).bogus;
    }
  });

  it('still checks PATH when searching the application folders fails', async () => {
    const exe = '/usr/bin/google-chrome';
    execSyncStub.throws(new Error('grep failed'));
    execFileSyncStub.returns(Buffer.from(`${exe}\n`));

    expect(await test(['/usr/share/applications/', exe])).to.deep.equal([
      { path: exe, quality: Quality.Stable },
    ]);
  });

  it('returns executables found in .desktop files', async () => {
    const exe = '/opt/google/chrome/google-chrome';
    execSyncStub.returns(Buffer.from(`${exe} --profile-directory\n`));

    expect(await test(['/usr/share/applications/', exe])).to.deep.equal([
      { path: exe, quality: Quality.Stable },
    ]);
  });
});
