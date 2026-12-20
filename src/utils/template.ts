export const PRABHA_CLIENT_IDS = [6, 7];
export const isPrabhaClient = (id?: number | string | null) =>
  PRABHA_CLIENT_IDS.includes(Number(id));