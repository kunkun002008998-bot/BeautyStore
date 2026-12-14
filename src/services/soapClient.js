
"use strict";

const soap = require("soap");
const config = require("../config");

// Địa chỉ SOAP Service
const endpoint =
    `${String(config.baseUrl).replace(/\/$/, "")}/soap`;

const wsdlUrl = `${endpoint}?wsdl`;

// Cache SOAP Client để không phải kết nối WSDL nhiều lần
let clientPromise = null;

/**
 * Khởi tạo và lấy SOAP Client.
 */
async function getSoapClient() {
    if (!clientPromise) {
        clientPromise = soap.createClientAsync(wsdlUrl)
            .then((client) => {
                client.setEndpoint(endpoint);
                return client;
            })
            .catch((error) => {
                clientPromise = null;
                throw error;
            });
    }

    return clientPromise;
}

/**
 * Gọi SOAP operation.
 *
 * Các operation cần xác thực:
 * - CreateOrder
 * - GetMyOrders
 */
async function callStoreSoap(operation, args = {}) {
    const client = await getSoapClient();

    const asyncMethod = client[`${operation}Async`];

    if (typeof asyncMethod !== "function") {
        throw new Error(
            `SOAP operation không tồn tại: ${operation}`
        );
    }

    let soapArgs = {
        ...args
    };

    // Thêm token nội bộ cho các operation cần xác thực
    if (
        operation === "CreateOrder" ||
        operation === "GetMyOrders"
    ) {
        if (!config.soapInternalToken) {
            throw new Error(
                "Thiếu SOAP_INTERNAL_TOKEN trong cấu hình."
            );
        }

        // Token nội bộ luôn được ưu tiên, không cho args ghi đè.
        soapArgs.token = config.soapInternalToken;
    }

    // Gọi SOAP operation
    const [response] = await asyncMethod.call(
        client,
        soapArgs
    );

    // Kiểm tra dữ liệu trả về
    const json = response && response.resultJson;

    if (typeof json !== "string") {
        throw new Error(
            `SOAP ${operation} trả về dữ liệu không hợp lệ.`
        );
    }

    // Chuyển resultJson thành object JavaScript
    try {
        return JSON.parse(json);
    } catch (error) {
        throw new Error(
            `Không thể phân tích JSON trả về từ SOAP ${operation}: ${error.message}`
        );
    }
}

module.exports = {
    getSoapClient,
    callStoreSoap
};
