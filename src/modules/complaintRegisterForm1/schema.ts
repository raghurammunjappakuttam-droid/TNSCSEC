import Joi from "joi";

export const form1Schema = Joi.object({
  serialNo: Joi.string().optional(),
  date: Joi.date().optional(),
  department_id: Joi.number().optional(),
  district_id: Joi.number().optional(),
  district: Joi.string().optional(),

  zone_id: Joi.number().optional(),
  societyName: Joi.string().optional(),
  petitionerNameAddr: Joi.string().optional(),
  briefNote: Joi.string().optional(),
  actionTakenReport: Joi.string().optional(),
  natureOfConclusion: Joi.string().optional(),
  prNo: Joi.string().optional(),
  remarks: Joi.string().optional(),
  mobileNumber: Joi.string().optional(),
  taluk: Joi.string().optional(),
  pincode: Joi.string().optional(),
  address: Joi.string().optional(),
});
