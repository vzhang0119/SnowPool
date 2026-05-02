import { Router, type IRouter } from "express";

const router: IRouter = Router();

const GTA_INTERSECTIONS = [
  { id: 1, name: "Yonge St & Bloor St", area: "Downtown Toronto" },
  { id: 2, name: "Yonge St & Eglinton Ave", area: "Midtown Toronto" },
  { id: 3, name: "Yonge St & Sheppard Ave", area: "North York" },
  { id: 4, name: "Yonge St & Finch Ave", area: "North York" },
  { id: 5, name: "Bathurst St & Bloor St", area: "Annex / West End" },
  { id: 6, name: "Spadina Ave & Bloor St", area: "Annex" },
  { id: 7, name: "Keele St & Eglinton Ave", area: "York" },
  { id: 8, name: "Dufferin St & Eglinton Ave", area: "York" },
  { id: 9, name: "Jane St & Finch Ave", area: "North York West" },
  { id: 10, name: "Islington Ave & Bloor St", area: "Etobicoke" },
  { id: 11, name: "Kipling Ave & Bloor St", area: "Etobicoke" },
  { id: 12, name: "Kennedy Rd & Eglinton Ave", area: "Scarborough" },
  { id: 13, name: "Mccowan Rd & Sheppard Ave", area: "Scarborough" },
  { id: 14, name: "Brimley Rd & Lawrence Ave", area: "Scarborough" },
  { id: 15, name: "Victoria Park Ave & Eglinton Ave", area: "East York" },
  { id: 16, name: "Don Mills Rd & Sheppard Ave", area: "North York East" },
  { id: 17, name: "Leslie St & Sheppard Ave", area: "North York East" },
  { id: 18, name: "Highway 400 & Major Mackenzie Dr", area: "Vaughan" },
  { id: 19, name: "Jane St & Rutherford Rd", area: "Vaughan" },
  { id: 20, name: "Weston Rd & Steeles Ave", area: "Vaughan / North York" },
  { id: 21, name: "Yonge St & Steeles Ave", area: "Markham / North York" },
  { id: 22, name: "Highway 7 & Warden Ave", area: "Markham" },
  { id: 23, name: "Hwy 404 & 16th Ave", area: "Markham" },
  { id: 24, name: "Hurontario St & Highway 401", area: "Mississauga" },
  { id: 25, name: "Hurontario St & Eglinton Ave", area: "Mississauga" },
  { id: 26, name: "Airport Rd & Derry Rd", area: "Mississauga Airport" },
  { id: 27, name: "Brampton Gateway Terminal", area: "Brampton" },
  { id: 28, name: "Kennedy Rd & Queen St E", area: "Brampton" },
  { id: 29, name: "Durham Region Transit Hub", area: "Oshawa" },
  { id: 30, name: "Park & Ride Hwy 400 & King Rd", area: "Bradford" },
];

router.get("/intersections", (_req, res) => {
  res.json(GTA_INTERSECTIONS);
});

export default router;
