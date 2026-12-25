export class KesalahanDomain extends Error {
  constructor(
    public readonly kode: string,
    public readonly status: number,
    pesan: string
  ) {
    super(pesan);
  }
}
