
function createStoreWsdl(serviceUrl) {
  const address = String(
    serviceUrl || "http://localhost:3001/soap"
  ).replace(/\/$/, "");

  return `<?xml version="1.0" encoding="UTF-8"?>
<definitions
  name="MakeupStoreBeautyService"
  targetNamespace="http://makeupstore.local/soap"
  xmlns="http://schemas.xmlsoap.org/wsdl/"
  xmlns:soap="http://schemas.xmlsoap.org/wsdl/soap/"
  xmlns:tns="http://makeupstore.local/soap"
  xmlns:xsd="http://www.w3.org/2001/XMLSchema">

  <types>
    <xsd:schema
      targetNamespace="http://makeupstore.local/soap"
      elementFormDefault="qualified">

      <xsd:element name="GetCatalogMetaRequest">
        <xsd:complexType><xsd:sequence/></xsd:complexType>
      </xsd:element>
      <xsd:element name="GetCatalogMetaResponse">
        <xsd:complexType><xsd:sequence>
          <xsd:element name="resultJson" type="xsd:string"/>
        </xsd:sequence></xsd:complexType>
      </xsd:element>

      <xsd:element name="GetProductsRequest">
        <xsd:complexType><xsd:sequence>
          <xsd:element name="page" type="xsd:string" minOccurs="0"/>
          <xsd:element name="limit" type="xsd:string" minOccurs="0"/>
          <xsd:element name="search" type="xsd:string" minOccurs="0"/>
          <xsd:element name="categoryId" type="xsd:string" minOccurs="0"/>
          <xsd:element name="brandId" type="xsd:string" minOccurs="0"/>
        </xsd:sequence></xsd:complexType>
      </xsd:element>
      <xsd:element name="GetProductsResponse">
        <xsd:complexType><xsd:sequence>
          <xsd:element name="resultJson" type="xsd:string"/>
        </xsd:sequence></xsd:complexType>
      </xsd:element>

      <xsd:element name="GetProductByIdRequest">
        <xsd:complexType><xsd:sequence>
          <xsd:element name="id" type="xsd:string"/>
        </xsd:sequence></xsd:complexType>
      </xsd:element>
      <xsd:element name="GetProductByIdResponse">
        <xsd:complexType><xsd:sequence>
          <xsd:element name="resultJson" type="xsd:string"/>
        </xsd:sequence></xsd:complexType>
      </xsd:element>

      <xsd:element name="CreateOrderRequest">
        <xsd:complexType><xsd:sequence>
          <xsd:element name="token" type="xsd:string"/>
          <xsd:element name="userId" type="xsd:string"/>
          <xsd:element name="shippingName" type="xsd:string"/>
          <xsd:element name="shippingPhone" type="xsd:string"/>
          <xsd:element name="shippingAddress" type="xsd:string"/>
          <xsd:element name="paymentMethod" type="xsd:string"/>
          <xsd:element name="itemsJson" type="xsd:string"/>
        </xsd:sequence></xsd:complexType>
      </xsd:element>
      <xsd:element name="CreateOrderResponse">
        <xsd:complexType><xsd:sequence>
          <xsd:element name="resultJson" type="xsd:string"/>
        </xsd:sequence></xsd:complexType>
      </xsd:element>

      <xsd:element name="GetMyOrdersRequest">
        <xsd:complexType><xsd:sequence>
          <xsd:element name="token" type="xsd:string"/>
          <xsd:element name="userId" type="xsd:string"/>
        </xsd:sequence></xsd:complexType>
      </xsd:element>
      <xsd:element name="GetMyOrdersResponse">
        <xsd:complexType><xsd:sequence>
          <xsd:element name="resultJson" type="xsd:string"/>
        </xsd:sequence></xsd:complexType>
      </xsd:element>

    </xsd:schema>
  </types>

  <message name="GetCatalogMetaInput">
    <part name="parameters" element="tns:GetCatalogMetaRequest"/>
  </message>
  <message name="GetCatalogMetaOutput">
    <part name="parameters" element="tns:GetCatalogMetaResponse"/>
  </message>

  <message name="GetProductsInput">
    <part name="parameters" element="tns:GetProductsRequest"/>
  </message>
  <message name="GetProductsOutput">
    <part name="parameters" element="tns:GetProductsResponse"/>
  </message>

  <message name="GetProductByIdInput">
    <part name="parameters" element="tns:GetProductByIdRequest"/>
  </message>
  <message name="GetProductByIdOutput">
    <part name="parameters" element="tns:GetProductByIdResponse"/>
  </message>

  <message name="CreateOrderInput">
    <part name="parameters" element="tns:CreateOrderRequest"/>
  </message>
  <message name="CreateOrderOutput">
    <part name="parameters" element="tns:CreateOrderResponse"/>
  </message>

  <message name="GetMyOrdersInput">
    <part name="parameters" element="tns:GetMyOrdersRequest"/>
  </message>
  <message name="GetMyOrdersOutput">
    <part name="parameters" element="tns:GetMyOrdersResponse"/>
  </message>

  <portType name="MakeupStoreBeautyPortType">
    <operation name="GetCatalogMeta">
      <input message="tns:GetCatalogMetaInput"/>
      <output message="tns:GetCatalogMetaOutput"/>
    </operation>
    <operation name="GetProducts">
      <input message="tns:GetProductsInput"/>
      <output message="tns:GetProductsOutput"/>
    </operation>
    <operation name="GetProductById">
      <input message="tns:GetProductByIdInput"/>
      <output message="tns:GetProductByIdOutput"/>
    </operation>
    <operation name="CreateOrder">
      <input message="tns:CreateOrderInput"/>
      <output message="tns:CreateOrderOutput"/>
    </operation>
    <operation name="GetMyOrders">
      <input message="tns:GetMyOrdersInput"/>
      <output message="tns:GetMyOrdersOutput"/>
    </operation>
  </portType>

  <binding
    name="MakeupStoreBeautyBinding"
    type="tns:MakeupStoreBeautyPortType">

    <soap:binding
      style="document"
      transport="http://schemas.xmlsoap.org/soap/http"/>

    <operation name="GetCatalogMeta">
      <soap:operation soapAction="http://makeupstore.local/soap/GetCatalogMeta"/>
      <input><soap:body use="literal"/></input>
      <output><soap:body use="literal"/></output>
    </operation>

    <operation name="GetProducts">
      <soap:operation soapAction="http://makeupstore.local/soap/GetProducts"/>
      <input><soap:body use="literal"/></input>
      <output><soap:body use="literal"/></output>
    </operation>

    <operation name="GetProductById">
      <soap:operation soapAction="http://makeupstore.local/soap/GetProductById"/>
      <input><soap:body use="literal"/></input>
      <output><soap:body use="literal"/></output>
    </operation>

    <operation name="CreateOrder">
      <soap:operation soapAction="http://makeupstore.local/soap/CreateOrder"/>
      <input><soap:body use="literal"/></input>
      <output><soap:body use="literal"/></output>
    </operation>

    <operation name="GetMyOrders">
      <soap:operation soapAction="http://makeupstore.local/soap/GetMyOrders"/>
      <input><soap:body use="literal"/></input>
      <output><soap:body use="literal"/></output>
    </operation>

  </binding>

  <service name="MakeupStoreBeautyService">
    <port
      name="MakeupStoreBeautyPort"
      binding="tns:MakeupStoreBeautyBinding">
      <soap:address location="${address}"/>
    </port>
  </service>
</definitions>`;
}

module.exports = { createStoreWsdl };
