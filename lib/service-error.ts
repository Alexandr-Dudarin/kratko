// Only deliberate, user-facing errors may cross the API boundary.
export class ServiceError extends Error {
  constructor(
    public status: number,
    message: string,
  ) {
    super(message);
  }
}
