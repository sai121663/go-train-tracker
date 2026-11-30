import trainImage from "../assets/go-train.png";

// The GO train picture used wherever the app shows a train
export default function TrainIcon({ className = "" }) {
  return <img src={trainImage} alt="" aria-hidden="true" className={`train-icon ${className}`.trim()} draggable={false} />;
}
