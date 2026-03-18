import { ComplaintRegisterForm2Service } from "../complaintRegisterForm2/complaintRegisterForm2Service";
import { generateExcelBuffer } from "../../utils/excelGenerator";
import { sendEmailWithAttachment } from "../../utils/mailer";
import prisma from "../../shared/prisma";

export const ComplaintRegisterForm1Service = {
  async create(data: any, file?: Express.Multer.File) {
    const validDate =
      data.date && !isNaN(new Date(data.date).getTime())
        ? new Date(data.date)
        : new Date();

    const savedForm = await prisma.complaint_register_form1.create({
      data: {
        serialNo: data.serialNo || "N/A",
        date: validDate,

        department_id: data.department_id
          ? Number(data.department_id)
          : null,

        district_id: data.district_id
          ? Number(data.district_id)
          : null,

        zone_id: data.zone_id ? Number(data.zone_id) : null,

        societyName: data.societyName || "Unknown Society",
        petitionerNameAddr: data.petitionerNameAddr || "Not Provided", 
        briefNote: data.briefNote || "No details provided",
        actionTakenReport: data.actionTakenReport || "Pending",
        natureOfConclusion: data.natureOfConclusion || "Under Review",
        prNo: data.prNo || "N/A",
        remarks: data.remarks || null,
        mobileNumber: data.mobileNumber || null,

        // ✅ PDF saved as BLOB
        pdfFile: file ? Buffer.from(file.buffer) : null,

        taluk: data.taluk || "Not Provided",
        pincode: data.pincode || null,
        address: data.address || "Not Provided",
      },
    });

    // Auto create Form2
    await ComplaintRegisterForm2Service.create(savedForm);

    this.sendEmailAsync(savedForm);

    return savedForm;
  },

  async getAll() {
    return prisma.complaint_register_form1.findMany({
      orderBy: { id: "desc" },
    });
  },

  async sendEmailAsync(savedForm: any) {
    try {
      const excelBuffer = await generateExcelBuffer([savedForm]);
      const buffer = Buffer.from(excelBuffer);

      await sendEmailWithAttachment({
        to: "mskannan7395@gmail.com",
        subject: `New Complaint Register Form1 Submission - ${savedForm.societyName}`,
        text: `A new Form1 submission received`,
        attachment: {
          filename: `complaint_register_form1_${savedForm.id}.xlsx`,
          content: buffer,
        },
      });
    } catch (err) {
      console.error("Email sending failed:", err);
    }
  },
};
