import { paymentCollection } from "./payment.model.ts";

const loadAllPayments = async () => {
    const cursor = await paymentCollection.find({});
    const result = await cursor.toArray();
    return result;
}

export default loadAllPayments;