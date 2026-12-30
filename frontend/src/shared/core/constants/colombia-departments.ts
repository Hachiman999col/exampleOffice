export type ColombiaRegion =
  | 'Amazonía'
  | 'Andina'
  | 'Caribe'
  | 'Insular'
  | 'Orinoquía'
  | 'Pacífica';

export interface ColombiaDepartment {
  /** DIVIPOLA code of the department. */
  code: string;
  name: string;
  capital: string;
  region: ColombiaRegion;
}

type DepartmentMeta = Omit<ColombiaDepartment, 'code'>;

/** Basic data for the departments of the Colombia GeoJSON, keyed by DIVIPOLA code. */
export const COLOMBIA_DEPARTMENTS: Record<string, DepartmentMeta> = {
  '05': { name: 'Antioquia', capital: 'Medellín', region: 'Andina' },
  '08': { name: 'Atlántico', capital: 'Barranquilla', region: 'Caribe' },
  '11': { name: 'Bogotá, D.C.', capital: 'Bogotá', region: 'Andina' },
  '13': { name: 'Bolívar', capital: 'Cartagena de Indias', region: 'Caribe' },
  '15': { name: 'Boyacá', capital: 'Tunja', region: 'Andina' },
  '17': { name: 'Caldas', capital: 'Manizales', region: 'Andina' },
  '18': { name: 'Caquetá', capital: 'Florencia', region: 'Amazonía' },
  '19': { name: 'Cauca', capital: 'Popayán', region: 'Pacífica' },
  '20': { name: 'Cesar', capital: 'Valledupar', region: 'Caribe' },
  '23': { name: 'Córdoba', capital: 'Montería', region: 'Caribe' },
  '25': { name: 'Cundinamarca', capital: 'Bogotá', region: 'Andina' },
  '27': { name: 'Chocó', capital: 'Quibdó', region: 'Pacífica' },
  '41': { name: 'Huila', capital: 'Neiva', region: 'Andina' },
  '44': { name: 'La Guajira', capital: 'Riohacha', region: 'Caribe' },
  '47': { name: 'Magdalena', capital: 'Santa Marta', region: 'Caribe' },
  '50': { name: 'Meta', capital: 'Villavicencio', region: 'Orinoquía' },
  '52': { name: 'Nariño', capital: 'Pasto', region: 'Pacífica' },
  '54': { name: 'Norte de Santander', capital: 'Cúcuta', region: 'Andina' },
  '63': { name: 'Quindío', capital: 'Armenia', region: 'Andina' },
  '66': { name: 'Risaralda', capital: 'Pereira', region: 'Andina' },
  '68': { name: 'Santander', capital: 'Bucaramanga', region: 'Andina' },
  '70': { name: 'Sucre', capital: 'Sincelejo', region: 'Caribe' },
  '73': { name: 'Tolima', capital: 'Ibagué', region: 'Andina' },
  '76': { name: 'Valle del Cauca', capital: 'Cali', region: 'Pacífica' },
  '81': { name: 'Arauca', capital: 'Arauca', region: 'Orinoquía' },
  '85': { name: 'Casanare', capital: 'Yopal', region: 'Orinoquía' },
  '86': { name: 'Putumayo', capital: 'Mocoa', region: 'Amazonía' },
  '88': {
    name: 'Archipiélago de San Andrés, Providencia y Santa Catalina',
    capital: 'San Andrés',
    region: 'Insular',
  },
  '91': { name: 'Amazonas', capital: 'Leticia', region: 'Amazonía' },
  '94': { name: 'Guainía', capital: 'Inírida', region: 'Amazonía' },
  '95': { name: 'Guaviare', capital: 'San José del Guaviare', region: 'Amazonía' },
  '97': { name: 'Vaupés', capital: 'Mitú', region: 'Amazonía' },
  '99': { name: 'Vichada', capital: 'Puerto Carreño', region: 'Orinoquía' },
};
