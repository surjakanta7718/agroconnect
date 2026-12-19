const respond = require("./respond");
const service = require("../services/sellOfferService");
module.exports = {
    createSellOffer: respond(req => service.create(req.user.id, req.body), 201),
    getMyOffers: respond(req => service.list({ farmerId: req.user.id }, true)),
    getAllPendingOffers: respond(() => service.list({ status: "pending" })),
    getOfferDetails: respond(req => service.details(req.user, req.params.offerId))
};
