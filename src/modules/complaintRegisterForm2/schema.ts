import Joi from "joi";

export const complaintRegisterForm2StatusSchema = Joi.object({
  status: Joi.string()
    .valid("pending", "approved", "rejected")
    .required(),

  approvedByName: Joi.when("status", {
    is: "approved",
    then: Joi.string().required(),
    otherwise: Joi.optional().allow(null),
  }),

  approvedPrNo: Joi.when("status", {
    is: "approved",
    then: Joi.string().required(),
    otherwise: Joi.optional().allow(null),
  }),

  approvedByNature: Joi.when("status", {
    is: "approved",
    then: Joi.string().required(),
    otherwise: Joi.optional().allow(null),
  }),

  approvedRemarks: Joi.when("status", {
    is: "approved",
    then: Joi.string().required(),
    otherwise: Joi.optional().allow(null),
  }),
});
