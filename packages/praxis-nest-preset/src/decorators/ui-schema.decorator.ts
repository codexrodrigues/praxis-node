import 'reflect-metadata';

export type UiFieldType =
  | 'text' | 'number' | 'boolean' | 'date' | 'email' | 'password' | 'url' | 'file' | 'json';

export type UiControlType =
  | 'input' | 'numeric-text-box' | 'checkbox' | 'date-picker' | 'date-time-picker' | 'time-picker'
  | 'textarea' | 'select' | 'multi-select' | 'grid' | 'range-slider' | 'text-area';

export interface UiSchemaOptions {
  name?: string;
  label?: string;
  description?: string;
  example?: string;
  placeholder?: string;
  defaultValue?: any;
  helpText?: string;
  hint?: string;
  type?: UiFieldType;
  controlType?: UiControlType;
  maxLength?: number;
  minLength?: number;
  multiple?: boolean;
  // Layout e ordem
  group?: string;
  order?: number | string;
  width?: string;
  isFlex?: boolean;
  displayOrientation?: string;
  // Comportamento e validação
  disabled?: boolean;
  readOnly?: boolean;
  editable?: boolean;
  sortable?: boolean;
  unique?: boolean;
  mask?: string;
  debounceTime?: number;
  validationMode?: string;
  validationTriggers?: string;
  // Visibilidade
  hidden?: boolean;
  tableHidden?: boolean;
  formHidden?: boolean;
  filterable?: boolean;
  hiddenCondition?: string;
  tooltipOnHover?: string;
  // Ícones
  icon?: string;
  iconPosition?: string;
  iconSize?: string;
  iconColor?: string;
  iconClass?: string;
  iconStyle?: string;
  iconFontSize?: string;
  // Opções e mapeamento
  valueField?: string;
  displayField?: string;
  endpoint?: string;
  emptyOptionText?: string;
  options?: any[];
  // Filtros
  filter?: string;
  filterOptions?: any[];
  filterControlType?: string;
  // Numéricos
  numericFormat?: string;
  numericStep?: number;
  numericMin?: number;
  numericMax?: number;
  numericMaxLength?: number;
  // Arquivos
  allowedFileTypes?: string;
  maxFileSize?: number;
  extraProperties?: Record<string, any>;
}

const UI_SCHEMA_KEY = Symbol('praxis:ui-schema');

export function UiSchema(options: UiSchemaOptions = {}) {
  return (target: any, propertyKey?: string | symbol) => {
    const existing = (Reflect as any).getMetadata(UI_SCHEMA_KEY, target.constructor) || {};
    if (propertyKey) {
      existing.properties = existing.properties || {};
      existing.properties[propertyKey as string] = {
        ...(existing.properties[propertyKey as string] || {}),
        ...options,
      };
    } else {
      existing.class = { ...(existing.class || {}), ...options };
    }
    (Reflect as any).defineMetadata(UI_SCHEMA_KEY, existing, target.constructor);
  };
}

export function getUiSchemaMetadata(target: any): any {
  return (Reflect as any).getMetadata(UI_SCHEMA_KEY, target) || {};
}

export const UI_SCHEMA_META_KEY = UI_SCHEMA_KEY;
