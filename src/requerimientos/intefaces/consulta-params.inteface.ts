export interface ConsultaSQL {
  query: string;
  parametros: ParametrosQuery[];
}

export type ParametrosQuery = string | Date | number | boolean;
