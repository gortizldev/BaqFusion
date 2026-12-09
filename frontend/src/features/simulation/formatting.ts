const number = new Intl.NumberFormat('es-CO', { maximumFractionDigits: 4 });

export function display(value: number | null) {
  return value === null ? 'Sin información' : number.format(value);
}

export function percent(value: number | null) {
  return value === null ? 'No aplica' : `${display(value)} %`;
}

export function cop(value: number | null) {
  return value === null ? 'Pendiente' : `COP ${display(value)}`;
}
