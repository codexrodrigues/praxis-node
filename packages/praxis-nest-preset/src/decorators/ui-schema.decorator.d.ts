import 'reflect-metadata';
export type UiFieldType = 'text' | 'number' | 'boolean' | 'date' | 'email' | 'password' | 'url' | 'file' | 'json';
export type UiControlType = 'input' | 'numeric-text-box' | 'checkbox' | 'date-picker' | 'date-time-picker' | 'time-picker' | 'textarea' | 'select' | 'multi-select' | 'grid' | 'range-slider' | 'text-area';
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
    extraProperties?: Record<string, any>;
}
export declare function UiSchema(options?: UiSchemaOptions): (target: any, propertyKey?: string | symbol) => void;
export declare function getUiSchemaMetadata(target: any): any;
export declare const UI_SCHEMA_META_KEY: symbol;
