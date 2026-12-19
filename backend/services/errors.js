class AppError extends Error {
    constructor(status, message) {
        super(message);
        this.status = status;
    }
}
const requireCondition = (condition, status, message) => {
    if (!condition) throw new AppError(status, message);
};
module.exports = { AppError, requireCondition };
