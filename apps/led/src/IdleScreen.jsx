// // iKRA Studio branding screen. Shown on the LED wall whenever no match is active.
// // Only the logo is an image; everything else is HTML/CSS (icons are inline SVG).
// import "./IdleScreen.css";
// import logo from "../../../branding/ikralogo.png";

// const CONTACTS = [
//   { name: "Rishika Rajput", phone: "+91 9028802444" },
//   { name: "Aditya Baldawa", phone: "+91 89839 85787" },
// ];
// const WEBSITE = "www.ikrastudio.in";
// const TAGLINE = ["Design", "Code", "Craft"];

// function PhoneIcon() {
//   return (
//     <svg
//       className="idle__icon"
//       viewBox="0 0 24 24"
//       aria-hidden="true"
//       focusable="false"
//     >
//       <path
//         fill="currentColor"
//         d="M6.62 10.79c1.44 2.83 3.76 5.14 6.59 6.59l2.2-2.2c.27-.27.67-.36 1.02-.24 1.12.37 2.33.57 3.57.57.55 0 1 .45 1 1V20c0 .55-.45 1-1 1-9.39 0-17-7.61-17-17 0-.55.45-1 1-1h3.5c.55 0 1 .45 1 1 0 1.25.2 2.45.57 3.57.11.35.03.74-.25 1.02l-2.2 2.2z"
//       />
//     </svg>
//   );
// }

// function GlobeIcon() {
//   return (
//     <svg
//       className="idle__icon"
//       viewBox="0 0 24 24"
//       aria-hidden="true"
//       focusable="false"
//     >
//       <g
//         fill="none"
//         stroke="currentColor"
//         strokeWidth="1.8"
//         strokeLinecap="round"
//       >
//         <circle cx="12" cy="12" r="9" />
//         <ellipse cx="12" cy="12" rx="4" ry="9" />
//         <path d="M3 12h18" />
//       </g>
//     </svg>
//   );
// }

// export default function IdleScreen() {
//   return (
//     <div className="idle" role="img" aria-label="iKRA Studio">
//       <div className="idle__stage">
//         <span className="idle__corner idle__corner--tl" aria-hidden="true" />
//         <span className="idle__corner idle__corner--br" aria-hidden="true" />

//         <main className="idle__main">
//           <img
//             className="idle__logo"
//             src={logo}
//             alt="iKRA Studio"
//             draggable="false"
//           />
//           <p className="idle__tagline">
//             {TAGLINE.map((word, i) => (
//               <span key={word} className="idle__tagline-item">
//                 {i > 0 && <span className="idle__bar" aria-hidden="true" />}
//                 {word}
//               </span>
//             ))}
//           </p>
//         </main>

//         <footer className="idle__footer">
//           <div className="idle__rule" aria-hidden="true" />

//           <div className="idle__contacts">
//             <div className="idle__contact">
//               <p className="idle__name">{CONTACTS[0].name}</p>
//               <p className="idle__phone">
//                 <PhoneIcon />
//                 {CONTACTS[0].phone}
//               </p>
//             </div>
//             <span className="idle__vrule" aria-hidden="true" />
//             <div className="idle__contact">
//               <p className="idle__name">{CONTACTS[1].name}</p>
//               <p className="idle__phone">
//                 <PhoneIcon />
//                 {CONTACTS[1].phone}
//               </p>
//             </div>
//           </div>

//           <p className="idle__web">
//             <GlobeIcon />
//             {WEBSITE}
//           </p>
//         </footer>
//       </div>
//     </div>
//   );
// }
