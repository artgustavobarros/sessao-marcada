export class InvalidEventDateRangeError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "InvalidEventDateRangeError";
  }
}

export class EventDateRange {
  private readonly _startDate: Date;
  private readonly _finishDate: Date;

  private constructor(startDate: Date, finishDate: Date) {
    this._startDate = startDate;
    this._finishDate = finishDate;
  }

  static reconstitute(startDate: Date, finishDate: Date): EventDateRange {
    return new EventDateRange(startDate, finishDate);
  }

  static create(
    startDate: Date,
    finishDate: Date,
    now: Date = new Date()
  ): EventDateRange {
    if (startDate.getTime() < now.getTime()) {
      throw new InvalidEventDateRangeError(
        "Start date must not be in the past"
      );
    }
    if (finishDate.getTime() < now.getTime()) {
      throw new InvalidEventDateRangeError(
        "Finish date must not be in the past"
      );
    }
    if (finishDate.getTime() <= startDate.getTime()) {
      throw new InvalidEventDateRangeError(
        "Finish date must be strictly after start date"
      );
    }
    return new EventDateRange(startDate, finishDate);
  }

  get startDate(): Date {
    return this._startDate;
  }

  get finishDate(): Date {
    return this._finishDate;
  }
}
