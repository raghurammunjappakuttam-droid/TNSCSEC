import { ComplaintStatusService } from "./complaintStatusService";

export const ComplaintStatusUsecase = {
  async getComplaintStatus(mobileNumber: string) {
    const result = await ComplaintStatusService.getByMobile(mobileNumber);

    if (!result || result.length === 0) {
      return {
        found: false,
        message: "No complaint found for this mobile number",
      };
    }

    const latest = result[0];

return {
  found: true,
  status: latest.status,
  complaintDetails: latest.complaint_register_form1,  // ✔ FIXED
};

  },
};
