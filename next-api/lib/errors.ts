/** Expected, user-facing error — mirrors HrApi/Common/AppException.cs. */
export class AppError extends Error {
  constructor(
    public status: number,
    public title: string,
    detail: string,
  ) {
    super(detail);
  }
  static notFound(what: string) {
    return new AppError(404, 'Not Found', `${what} was not found.`);
  }
  static conflict(detail: string) {
    return new AppError(409, 'Conflict', detail);
  }
  static badRequest(detail: string) {
    return new AppError(400, 'Bad Request', detail);
  }
  static unauthorized(detail: string) {
    return new AppError(401, 'Unauthorized', detail);
  }
  static forbidden() {
    return new AppError(403, 'Forbidden', 'You do not have access to this resource.');
  }
}
