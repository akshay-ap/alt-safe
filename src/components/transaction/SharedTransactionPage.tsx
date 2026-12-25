import { useLocation } from "react-router-dom";
import AggregateSignaturesAndExecute from "./AggregateSignaturesAndExecute";

/** Opening another share link in the same tab starts over, so the page never shows the previous transaction. */
const SharedTransactionPage: React.FC = () => <AggregateSignaturesAndExecute key={useLocation().hash} />;

export default SharedTransactionPage;
