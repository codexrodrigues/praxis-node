import 'reflect-metadata';
export type ValidationRule = {
    type: 'required';
} | {
    type: 'maxLength';
    value: number;
} | {
    type: 'minLength';
    value: number;
} | {
    type: 'email';
} | {
    type: 'pattern';
    value: string;
} | {
    type: 'min';
    value: number;
} | {
    type: 'max';
    value: number;
} | {
    type: 'format';
    value: 'date' | 'date-time' | 'email' | string;
};
export declare function addValidationMeta(target: any, propertyKey: string, rule: ValidationRule): void;
export declare function UiIsNotEmpty(): PropertyDecorator;
export declare function UiMaxLength(len: number): PropertyDecorator;
export declare function UiMinLength(len: number): PropertyDecorator;
export declare function UiIsEmail(): PropertyDecorator;
export declare function getValidationMeta(target: any): Record<string, ValidationRule[]>;
export declare function toXUiValidation(meta: Record<string, ValidationRule[]>): Record<string, any>;
