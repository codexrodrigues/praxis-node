import 'reflect-metadata';
import assert from 'assert';
import { getValidationMeta, toXUiValidation, UiIsEmail, UiIsNotEmpty, UiMaxLength } from '../src/validation/validation-bridge';

// Try to also use class-validator when available (seed app provides it)
let cv: any;
try { cv = require('class-validator'); } catch {}

class SampleDTO {}

if (cv) {
  class CVDTO {
    @cv.IsNotEmpty()
    name!: string;

    @cv.IsEmail()
    email!: string;

    @cv.MaxLength(10)
    code!: string;

    @cv.IsOptional()
    optional?: string;
  }

  (SampleDTO as any) = CVDTO;
} else {
  class LegacyDTO {
    @UiIsNotEmpty()
    name!: string;
    @UiIsEmail()
    email!: string;
    @UiMaxLength(10)
    code!: string;
  }
  (SampleDTO as any) = LegacyDTO;
}

export async function run() {
  const meta = getValidationMeta(SampleDTO);
  const xui = toXUiValidation(meta);
  assert.ok(xui.name?.required, 'name required');
  assert.ok(xui.email?.format === 'email', 'email format');
  assert.ok(xui.code?.maxLength === 10, 'code maxLength');
  console.log('validation-bridge: OK');
}

if (require.main === module) run();

