const { getCollections } = require("../../config/db");

async function submitContactMessage(req, res) {
  try {
    const { name, email, phone, message } = req.body || {};

    if (!name || !email || !message) {
      return res.status(400).json({
        success: false,
        message: "Name, email, and message are required.",
      });
    }

    const { contactsCollection } = await getCollections();
    const doc = {
      name: name.trim(),
      email: email.trim().toLowerCase(),
      phone: (phone || "").trim(),
      message: message.trim(),
      createdAt: new Date(),
    };

    const result = await contactsCollection.insertOne(doc);

    return res.status(201).json({
      success: true,
      message:
        "Thank you for reaching out! Our blood bank support team will contact you shortly.",
      id: result.insertedId,
    });
  } catch (error) {
    console.error("submitContactMessage error:", error);
    return res.status(500).json({
      success: false,
      message: "Failed to submit your message. Please try again.",
    });
  }
}

module.exports = { submitContactMessage };
