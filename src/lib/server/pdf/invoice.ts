import PDFDocument from "pdfkit/js/pdfkit.standalone";
import type { Client, Work, Material, BusinessSettings } from "../db/schema";

export type InvoiceType = 'quote' | 'invoice';

export type InvoiceData = {
    type: InvoiceType;
    invoiceNumber: string;
    jobNumber: number;
    date: Date;
    dueDate?: Date;
    client: Client | null;
    works: (Work & { materials: Material[] })[];
    businessSettings: BusinessSettings;
    showMaterials: boolean;
    showLabour: boolean;
    showPaymentDetails: boolean;
    discount: number;
    notes?: string;
}

class ModernInvoiceGenerator {
    doc: PDFKit.PDFDocument;
    data: InvoiceData;
    primaryColor: string = '#2563eb'; // Blue
    accentColor: string = '#64748b'; // Slate gray
    pageWidth: number = 595.28; // A4 width in points
    margin: number = 50;

    constructor(data: InvoiceData) {
        this.doc = new PDFDocument({
            margin: this.margin,
            size: 'A4'
        });
        this.data = data;
    }

    generateInvoice() {
        this.addHeader();
        this.addBusinessAndClientInfo();
        this.addInvoiceDetails();
        this.addTotalHighlight();
        this.addWorksTable();
        this.ensureSpaceForTotals();
        this.addTotalsSection();
        this.addFooter();
        this.doc.end();
    }

    addHeader() {
        const headerY = 50;

        let headerText = "";
        if (this.data.type == 'quote') {
            headerText = "QUOTE"
        } else if (this.data.type == 'invoice') {
            headerText = "TAX INVOICE"
        }

        // Document type (QUOTE or INVOICE) - large and bold
        this.doc
            .fontSize(32)
            .fillColor(this.primaryColor)
            .font('Helvetica-Bold')
            .text(headerText.toUpperCase(), this.margin, headerY);

        // Logo space (top right) - if logo exists
        if (this.data.businessSettings.logo) {
            // Add logo here if needed
            // this.doc.image(this.data.businessSettings.logo, this.pageWidth - this.margin - 100, headerY, { width: 100 });
        }

        // Add divider line
        this.doc
            .strokeColor(this.primaryColor)
            .lineWidth(2)
            .moveTo(this.margin, headerY + 45)
            .lineTo(this.pageWidth - this.margin, headerY + 45)
            .stroke();
    }

    addBusinessAndClientInfo() {
        const startY = 120;
        const columnWidth = (this.pageWidth - 2 * this.margin) / 2;

        // Business Details (Left Column)
        this.doc
            .fontSize(10)
            .fillColor(this.accentColor)
            .font('Helvetica-Bold')
            .text('FROM', this.margin, startY);

        let currentY = startY + 15;
        this.doc
            .fontSize(12)
            .fillColor('black')
            .font('Helvetica-Bold')
            .text(this.data.businessSettings.businessName || 'Business Name', this.margin, currentY);

        currentY += 15;
        this.doc.fontSize(9).font('Helvetica').fillColor('#4b5563');

        if (this.data.businessSettings.abn) {
            this.doc.text(`ABN: ${this.data.businessSettings.abn}`, this.margin, currentY);
            currentY += 12;
        }

        if (this.data.businessSettings.address) {
            this.doc.text(this.data.businessSettings.address, this.margin, currentY, { width: columnWidth - 20 });
            currentY += 12;
        }

        if (this.data.businessSettings.phone) {
            this.doc.text(`Phone: ${this.data.businessSettings.phone}`, this.margin, currentY);
            currentY += 12;
        }

        if (this.data.businessSettings.email) {
            this.doc.text(`Email: ${this.data.businessSettings.email}`, this.margin, currentY);
        }

        // Client Details (Right Column)
        const rightColumnX = this.margin + columnWidth + 20;
        currentY = startY;

        this.doc
            .fontSize(10)
            .fillColor(this.accentColor)
            .font('Helvetica-Bold')
            .text('BILL TO', rightColumnX, currentY);

        currentY += 15;

        if (this.data.client) {
            this.doc
                .fontSize(12)
                .fillColor('black')
                .font('Helvetica-Bold')
                .text(this.data.client.name, rightColumnX, currentY);

            currentY += 15;
            this.doc.fontSize(9).font('Helvetica').fillColor('#4b5563');

            if (this.data.client.email) {
                this.doc.text(this.data.client.email, rightColumnX, currentY);
                currentY += 12;
            }

            if (this.data.client.phone) {
                this.doc.text(this.data.client.phone, rightColumnX, currentY);
                currentY += 12;
            }

            if (this.data.client.address) {
                this.doc.text(this.data.client.address, rightColumnX, currentY, { width: columnWidth - 20 });
            }
        } else {
            this.doc
                .fontSize(9)
                .fillColor('#9ca3af')
                .font('Helvetica')
                .text('No client specified', rightColumnX, currentY);
        }
    }

    addInvoiceDetails() {
        const detailsY = 240;
        const boxWidth = 220;
        const leftBoxX = this.margin;

        // Create gray details box on the LEFT
        this.doc
            .fillColor('#f3f4f6')
            .rect(leftBoxX, detailsY, boxWidth, 90)
            .fill();

        this.doc.fontSize(9).fillColor('#4b5563').font('Helvetica');

        let currentY = detailsY + 10;

        // Invoice/Quote Number
        this.doc
            .fillColor(this.accentColor)
            .text(`${this.data.type === 'invoice' ? 'Invoice' : 'Quote'} #:`, leftBoxX + 10, currentY)
            .fillColor('black')
            .font('Helvetica-Bold')
            .text(this.data.invoiceNumber, leftBoxX + 120, currentY, { align: 'right', width: 90 });

        currentY += 15;

        // Job Number
        this.doc
            .font('Helvetica')
            .fillColor(this.accentColor)
            .text('Job #:', leftBoxX + 10, currentY)
            .fillColor('black')
            .font('Helvetica-Bold')
            .text(`#${this.data.jobNumber}`, leftBoxX + 120, currentY, { align: 'right', width: 90 });

        currentY += 15;

        // Date
        this.doc
            .font('Helvetica')
            .fillColor(this.accentColor)
            .text('Date:', leftBoxX + 10, currentY)
            .fillColor('black')
            .text(this.data.date.toLocaleDateString('en-AU'), leftBoxX + 120, currentY, { align: 'right', width: 90 });

        currentY += 15;

        // Due Date (for invoices)
        if (this.data.type === 'invoice' && this.data.dueDate) {
            this.doc
                .fillColor(this.accentColor)
                .text('Due Date:', leftBoxX + 10, currentY)
                .fillColor('black')
                .text(this.data.dueDate.toLocaleDateString('en-AU'), leftBoxX + 120, currentY, { align: 'right', width: 90 });
        }
    }

    addTotalHighlight() {
        const highlightY = 240;
        const boxWidth = 240;
        const rightBoxX = this.pageWidth - this.margin - boxWidth;

        const subtotal = this.calculateSubtotal();
        const discountAmount = subtotal * (this.data.discount / 100);
        const afterDiscount = subtotal - discountAmount;
        const gstAmount = afterDiscount * 0.1; // 10% GST for Australia
        const total = afterDiscount + gstAmount;

        // Create blue highlighted box for total on the RIGHT
        this.doc
            .fillColor(this.primaryColor)
            .rect(rightBoxX, highlightY, boxWidth, 90)
            .fill();

        this.doc
            .fontSize(12)
            .fillColor('white')
            .font('Helvetica')
            .text('TOTAL AMOUNT', rightBoxX + 15, highlightY + 15);

        this.doc
            .fontSize(32)
            .font('Helvetica-Bold')
            .text(
                `$${total.toFixed(2)}`,
                rightBoxX + 15,
                highlightY + 35
            );

        // Add GST label (positioned properly below the total)
        this.doc
            .fontSize(9)
            .font('Helvetica')
            .fillColor('white')
            .text('(inc. GST)', rightBoxX + 15, highlightY + 70);
    }

    addWorksTable() {
        let tableY = 350;

        // Table header
        this.doc
            .fontSize(10)
            .fillColor('white')
            .font('Helvetica-Bold');

        // Header background
        this.doc
            .fillColor(this.accentColor)
            .rect(this.margin, tableY, this.pageWidth - 2 * this.margin, 25)
            .fill();

        tableY += 8;

        // Column headers
        this.doc
            .fillColor('white')
            .text('Description', this.margin + 10, tableY)
            .text('Qty', this.pageWidth - this.margin - 180, tableY, { width: 40, align: 'center' })
            .text('Rate', this.pageWidth - this.margin - 130, tableY, { width: 60, align: 'right' })
            .text('Amount', this.pageWidth - this.margin - 60, tableY, { width: 50, align: 'right' });

        tableY += 25;

        // Table rows
        this.doc.fontSize(9).font('Helvetica').fillColor('black');

        this.data.works.forEach((work, index) => {
            const labourCost = work.labourCostOverride ?? (work.labourHours * work.labourRate);
            const materialCost = work.materialCostOverride ??
                work.materials.reduce((sum, m) => sum + (m.quantity * m.cost), 0);
            const workTotal = labourCost + materialCost;

            // Calculate row height
            let rowHeight = 18; // Base height for title

            if (work.description) {
                const descHeight = this.doc.fontSize(8).heightOfString(work.description, {
                    width: 300,
                    lineGap: 2
                });
                rowHeight += descHeight + 4; // Add description height + small gap
            }

            if (work.labourHours > 0 && this.data.showLabour) {
                rowHeight += 12; // Labour line
            }

            if (this.data.showMaterials && work.materials.length > 0) {
                rowHeight += work.materials.length * 12; // Each material line
            }

            rowHeight = Math.max(rowHeight, 20); // Minimum row height
            rowHeight += 8; // Bottom padding

            // Alternate row background
            if (index % 2 === 0) {
                this.doc
                    .fillColor('#f9fafb')
                    .rect(this.margin, tableY - 5, this.pageWidth - 2 * this.margin, rowHeight)
                    .fill();
            }

            // Work title and amount
            this.doc
                .fillColor('black')
                .font('Helvetica-Bold')
                .text(work.title, this.margin + 10, tableY, { width: 250 })
                .text('', this.pageWidth - this.margin - 180, tableY, { width: 40, align: 'center' })
                .text('', this.pageWidth - this.margin - 130, tableY, { width: 60, align: 'right' })
                .text(`$${workTotal.toFixed(2)}`, this.pageWidth - this.margin - 60, tableY, { width: 50, align: 'right' });

            let currentY = tableY + 18;

            // Work description (if exists)
            if (work.description) {
                this.doc
                    .fontSize(8)
                    .fillColor('#6b7280')
                    .font('Helvetica')
                    .text(work.description, this.margin + 20, currentY, { width: 300 });
                currentY += this.doc.fontSize(8).heightOfString(work.description, {
                    width: 300,
                    lineGap: 2
                }) + 4;
            }

            // Labour details
            if (work.labourHours > 0 && this.data.showLabour) {
                this.doc
                    .fontSize(8)
                    .fillColor('#6b7280')
                    .text(`Labour: ${work.labourHours}h @ $${work.labourRate}/h`, this.margin + 20, currentY);
                currentY += 12;
            }

            // Materials (if enabled)
            if (this.data.showMaterials && work.materials.length > 0) {
                work.materials.forEach(material => {
                    const matTotal = material.quantity * material.cost;
                    this.doc
                        .fontSize(8)
                        .fillColor('#6b7280')
                        .text(`• ${material.name}`, this.margin + 20, currentY)
                        .text(`${material.quantity}`, this.pageWidth - this.margin - 180, currentY, { width: 40, align: 'center' })
                        .text(`$${material.cost.toFixed(2)}`, this.pageWidth - this.margin - 130, currentY, { width: 60, align: 'right' })
                        .text(`$${matTotal.toFixed(2)}`, this.pageWidth - this.margin - 60, currentY, { width: 50, align: 'right' });
                    currentY += 12;
                });
            }

            // Store the new tableY accounting for the row height
            const newTableY = tableY + rowHeight;

            // Check if we need a new page before adding the next row
            if (newTableY > 700) {
                this.doc.addPage();
                tableY = 50;
            } else {
                tableY = newTableY;
            }
        });
    }

    ensureSpaceForTotals() {
        // Ensure the entire totals section fits on the remaining page space
        const estimatedTotalsHeight = 120; // Conservative estimate for totals section height
        if (this.doc.y + estimatedTotalsHeight > 700) {
            this.doc.addPage();
        }
    }

    addTotalsSection() {
        let totalsY = this.doc.y + 30;

        const subtotal = this.calculateSubtotal();
        const discountAmount = subtotal * (this.data.discount / 100);
        const afterDiscount = subtotal - discountAmount;
        const gstAmount = afterDiscount * 0.1;
        const total = afterDiscount + gstAmount;

        const rightX = this.pageWidth - this.margin - 150;

        // Divider line
        this.doc
            .strokeColor('#e5e7eb')
            .lineWidth(1)
            .moveTo(rightX - 20, totalsY)
            .lineTo(this.pageWidth - this.margin, totalsY)
            .stroke();

        totalsY += 15;

        this.doc.fontSize(10).font('Helvetica').fillColor('#4b5563');

        // Subtotal
        this.doc
            .text('Subtotal:', rightX, totalsY)
            .font('Helvetica-Bold')
            .fillColor('black')
            .text(`$${subtotal.toFixed(2)}`, rightX + 80, totalsY, { align: 'right', width: 70 });

        totalsY += 18;

        // Discount (if applicable)
        if (this.data.discount > 0) {
            this.doc
                .font('Helvetica')
                .fillColor('#4b5563')
                .text(`Discount (${this.data.discount}%):`, rightX, totalsY)
                .fillColor('#dc2626')
                .text(`-$${discountAmount.toFixed(2)}`, rightX + 80, totalsY, { align: 'right', width: 70 });

            totalsY += 18;
        }

        // GST
        this.doc
            .fillColor('#4b5563')
            .text('GST (10%):', rightX, totalsY)
            .fillColor('black')
            .font('Helvetica-Bold')
            .text(`$${gstAmount.toFixed(2)}`, rightX + 80, totalsY, { align: 'right', width: 70 });

        totalsY += 25;

        // Total line
        this.doc
            .strokeColor(this.primaryColor)
            .lineWidth(2)
            .moveTo(rightX - 20, totalsY)
            .lineTo(this.pageWidth - this.margin, totalsY)
            .stroke();

        totalsY += 12;

        // Final total
        this.doc
            .fontSize(14)
            .fillColor(this.primaryColor)
            .font('Helvetica-Bold')
            .text('TOTAL:', rightX, totalsY)
            .fontSize(16)
            .text(`$${total.toFixed(2)}`, rightX + 80, totalsY, { align: 'right', width: 70 });
    }

    addFooter() {
        const footerY = this.doc.y + 40;
        let currentY = footerY;

        // Payment details section - PROMINENT BOX (shown only if enabled)
        if (this.data.showPaymentDetails && this.data.businessSettings.bsb) {
            const boxWidth = 350;
            const boxHeight = 85;

            // Draw prominent box with blue border and light background
            this.doc
                .strokeColor(this.primaryColor)
                .lineWidth(2)
                .fillColor('#eff6ff')
                .rect(this.margin, currentY, boxWidth, boxHeight)
                .fillAndStroke();

            currentY += 12;

            this.doc
                .fontSize(11)
                .fillColor(this.primaryColor)
                .font('Helvetica-Bold')
                .text('PAYMENT DETAILS', this.margin + 15, currentY);

            currentY += 18;
            this.doc.fontSize(10).font('Helvetica-Bold').fillColor('#1e40af');

            if (this.data.businessSettings.accountName) {
                this.doc.text(`Account Name: `, this.margin + 15, currentY, { continued: true })
                    .font('Helvetica')
                    .fillColor('black')
                    .text(this.data.businessSettings.accountName);
                currentY += 14;
            }

            if (this.data.businessSettings.bsb) {
                this.doc.font('Helvetica-Bold').fillColor('#1e40af')
                    .text(`BSB: `, this.margin + 15, currentY, { continued: true })
                    .font('Helvetica')
                    .fillColor('black')
                    .text(this.data.businessSettings.bsb);
                currentY += 14;
            }

            if (this.data.businessSettings.accountNumber) {
                this.doc.font('Helvetica-Bold').fillColor('#1e40af')
                    .text(`Account Number: `, this.margin + 15, currentY, { continued: true })
                    .font('Helvetica')
                    .fillColor('black')
                    .text(this.data.businessSettings.accountNumber);
                currentY += 14;
            }

            currentY += 20;
        }

        // Terms & Conditions section (use custom terms or default from business settings)
        const termsToDisplay = this.data.notes || this.data.businessSettings.terms;
        if (termsToDisplay) {
            this.doc
                .fontSize(10)
                .fillColor(this.accentColor)
                .font('Helvetica-Bold')
                .text('TERMS & CONDITIONS', this.margin, currentY);

            currentY += 12;
            this.doc
                .fontSize(8)
                .fillColor('#6b7280')
                .font('Helvetica')
                .text(termsToDisplay, this.margin, currentY, {
                    width: this.pageWidth - 2 * this.margin,
                    lineGap: 2
                });
        }
    }

    calculateSubtotal(): number {
        return this.data.works.reduce((sum, work) => {
            const labourCost = work.labourCostOverride ?? (work.labourHours * work.labourRate);
            const materialCost = work.materialCostOverride ??
                work.materials.reduce((matSum, m) => matSum + (m.quantity * m.cost), 0);
            return sum + labourCost + materialCost;
        }, 0);
    }
}

export function createInvoice(
    type: InvoiceType,
    invoiceNumber: string,
    jobNumber: number,
    date: Date,
    client: Client | null,
    works: (Work & { materials: Material[] })[],
    businessSettings: BusinessSettings,
    options: {
        showMaterials?: boolean;
        showLabour?: boolean;
        showPaymentDetails?: boolean;
        discount?: number;
        terms?: string;
        dueDate?: Date;
    } = {},
    hooks: (doc: PDFKit.PDFDocument) => void
) {
    const invoiceData: InvoiceData = {
        type,
        invoiceNumber,
        jobNumber,
        date,
        dueDate: options.dueDate,
        client,
        works,
        businessSettings,
        showMaterials: options.showMaterials ?? true,
        showLabour: options.showLabour ?? true,
        showPaymentDetails: options.showPaymentDetails ?? true,
        discount: options.discount ?? 0,
        notes: options.terms,
    };

    const generator = new ModernInvoiceGenerator(invoiceData);
    hooks(generator.doc)
    generator.generateInvoice();
}
