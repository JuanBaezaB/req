import {
  registerDecorator,
  ValidationArguments,
  ValidationOptions,
} from 'class-validator';

/**
 * Valida que el valor sea un UUID (v4) o lista de UUIDs,
 * sin espacios ni caracteres adicionales.
 */
export function IsUniqueIdentifier(validationOptions?: ValidationOptions) {
  return function (object: object, propertyName: string) {
    registerDecorator({
      name: 'isUniqueIdentifier',
      target: object.constructor,
      propertyName,
      options: validationOptions,
      validator: {
        validate(value) {
          const uuidRegex =
            /^[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12}$/;

          // Si es un solo string
          if (typeof value === 'string') {
            return uuidRegex.test(value.trim());
          }

          // Si es un arreglo de strings
          if (Array.isArray(value)) {
            return value.every(
              (v) => typeof v === 'string' && uuidRegex.test(v.trim()),
            );
          }

          return false;
        },
        defaultMessage(args: ValidationArguments) {
          return `${args.property} debe ser un UUID válido o una lista de UUIDs válidos`;
        },
      },
    });
  };
}
