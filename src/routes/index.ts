import { Router } from "express";

import departmentRoute from "../modules/dropDown/department/departmentRoute";
import districtRoute from "../modules/dropDown/district/districtRoute";
import zoneRoute from "../modules/dropDown/zone/zoneRoute";
import authRoute from "../modules/auth/authRoute";


import complaintRegisterForm1Route from "../modules/complaintRegisterForm1/complaintRegisterForm1Route";
import complaintRegisterForm2Route from "../modules/complaintRegisterForm2/complaintRegisterForm2Route";
import complaintStatusRoute from "../modules/complaintStatus/complaintStatusRoute";


import form1Route from "../modules/form1/form1Route";
import form2Route from "../modules/form2/form2Routes";   
import form3Route from "../modules/form3/form3Route";
import form4Route from "../modules/form4/form4Routes";
import form5Route from "../modules/form5/form5Routes";
import form6Route from "../modules/form6/form6Routes";
import form7Route from "../modules/form7/form7Route";
import form8Route from "../modules/form8/form8Routes";
import form9Route from "../modules/form9/form9Routes";
import form10Route from "../modules/form10/form10Routes";
import form5bRoute from "../modules/form5b/form5bRoutes";


export const route = Router();


route.use("/api/departments", departmentRoute);
route.use("/api/districts", districtRoute);
route.use("/api/zones", zoneRoute);


route.use("/api/auth", authRoute);


route.use("/api/complaint-register-form1", complaintRegisterForm1Route);
route.use("/api/complaint-register-form2", complaintRegisterForm2Route);
route.use("/api/complaint-status", complaintStatusRoute);


route.use("/api/form1", form1Route);
 route.use("/api/form2", form2Route);  
route.use("/api/form3", form3Route);  
 route.use("/api/form4", form4Route);
 route.use("/api/form5", form5Route);
route.use("/api/form5b", form5bRoute);
 route.use("/api/form6", form6Route);
 route.use("/api/form7", form7Route);
 route.use("/api/form8", form8Route);
route.use("/api/form9", form9Route);
route.use("/api/form10", form10Route);