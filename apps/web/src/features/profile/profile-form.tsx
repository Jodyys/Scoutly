"use client";

import { BookOpen, BriefcaseBusiness, Plus, Save, Sparkles, Trash2, UserRound } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, useTransition, type ComponentProps, type ReactNode } from "react";
import { FormProvider, useFieldArray, useForm, useFormContext, useWatch, type FieldPath } from "react-hook-form";
import { Notice } from "@/components/notice";
import { Button, buttonVariants } from "@/components/ui/button";
import { saveCandidateProfile } from "./actions";
import { emptyEducation, emptyExperience, emptyProfile, profileSchema, type ProfileInput, type SavedProfile } from "./schema";

type FieldProps = Omit<ComponentProps<"input">, "name"> & {
  name: FieldPath<ProfileInput>;
  label: string;
  hint?: string;
  multiline?: boolean;
  choices?: [string, string][];
};

function Field({ name, label, hint, multiline, choices, required, ...input }: FieldProps) {
  const { register, getFieldState, formState } = useFormContext<ProfileInput>();
  const error = getFieldState(name, formState).error;
  const attributes = {
    id: name,
    "aria-invalid": Boolean(error),
    "aria-describedby": error ? `${name}-error` : hint ? `${name}-hint` : undefined,
    required,
    ...register(name),
  };

  return (
    <div className="field">
      <label htmlFor={name}>{label}{required && <span className="required-mark" aria-hidden="true"> *</span>}</label>
      {choices ? <select {...attributes}>{choices.map(([value, text]) => <option key={value} value={value}>{text}</option>)}</select> :
        multiline ? <textarea {...attributes} rows={4} maxLength={input.maxLength} placeholder={input.placeholder} /> :
          <input {...input} {...attributes} />}
      {error ? <span className="field-error" id={`${name}-error`}>{error.message}</span> : hint && <span className="field-hint" id={`${name}-hint`}>{hint}</span>}
    </div>
  );
}

function Section({ icon, title, description, children }: { icon: ReactNode; title: string; description: string; children: ReactNode }) {
  return (
    <section className="panel form-section">
      <div className="section-heading"><span className="section-icon">{icon}</span><div><h2>{title}</h2><p>{description}</p></div></div>
      {children}
    </section>
  );
}

function EducationFields() {
  const { control } = useFormContext<ProfileInput>();
  const { fields, append, remove } = useFieldArray({ control, name: "educations" });

  return (
    <Section icon={<BookOpen size={19} />} title="Pendidikan" description="Tambahkan pendidikan formal yang relevan.">
      {fields.map(({ id }, index) => <fieldset className="repeat-block" key={id}>
        <legend>Pendidikan {index + 1}</legend>
        <Button variant="ghost" size="small" className="remove-row" onClick={() => remove(index)} aria-label={`Hapus pendidikan ${index + 1}`}><Trash2 size={17} /></Button>
        <div className="field-grid">
          <Field name={`educations.${index}.institution`} label="Institusi" maxLength={160} required />
          <Field name={`educations.${index}.degree`} label="Jenjang" maxLength={80} placeholder="D3, S1, dan lainnya" />
          <Field name={`educations.${index}.major`} label="Jurusan" maxLength={120} />
          <div className="field-grid compact"><Field name={`educations.${index}.startYear`} label="Tahun mulai" inputMode="numeric" maxLength={4} /><Field name={`educations.${index}.endYear`} label="Tahun selesai" inputMode="numeric" maxLength={4} /></div>
        </div>
      </fieldset>)}
      <Button variant="outline" size="small" onClick={() => append(emptyEducation)} disabled={fields.length >= 20}><Plus size={16} /> Tambah pendidikan</Button>
    </Section>
  );
}

function ExperienceFields({ index }: { index: number }) {
  const { control, register, setValue } = useFormContext<ProfileInput>();
  const current = useWatch({ control, name: `experiences.${index}.isCurrent` });

  return (
    <div className="field-grid">
      <Field name={`experiences.${index}.company`} label="Perusahaan" maxLength={160} required />
      <Field name={`experiences.${index}.jobTitle`} label="Jabatan" maxLength={120} required />
      <Field name={`experiences.${index}.location`} label="Lokasi" maxLength={100} />
      <label className="check-field"><input type="checkbox" {...register(`experiences.${index}.isCurrent`, { onChange: (event) => { if (event.target.checked) setValue(`experiences.${index}.endDate`, "", { shouldDirty: true }); } })} /> Saya masih bekerja di sini</label>
      <Field name={`experiences.${index}.startDate`} label="Tanggal mulai" type="date" />
      <Field name={`experiences.${index}.endDate`} label="Tanggal selesai" type="date" disabled={current} />
      <div className="field-full"><Field name={`experiences.${index}.description`} label="Deskripsi" multiline maxLength={1000} /></div>
    </div>
  );
}

function ExperienceSection() {
  const { control } = useFormContext<ProfileInput>();
  const { fields, append, remove } = useFieldArray({ control, name: "experiences" });

  return (
    <Section icon={<BriefcaseBusiness size={19} />} title="Pengalaman kerja" description="Cantumkan posisi, magang, atau pengalaman profesional Anda.">
      {fields.map(({ id }, index) => <fieldset className="repeat-block" key={id}>
        <legend>Pengalaman {index + 1}</legend>
        <Button variant="ghost" size="small" className="remove-row" onClick={() => remove(index)} aria-label={`Hapus pengalaman ${index + 1}`}><Trash2 size={17} /></Button>
        <ExperienceFields index={index} />
      </fieldset>)}
      <Button variant="outline" size="small" onClick={() => append(emptyExperience)} disabled={fields.length >= 20}><Plus size={16} /> Tambah pengalaman</Button>
    </Section>
  );
}

export function ProfileForm({ profile, email, onboarding }: { profile: SavedProfile | null; email: string; onboarding: boolean }) {
  const form = useForm<ProfileInput>({ defaultValues: profile ?? emptyProfile });
  const [version, setVersion] = useState(profile?.version ?? null);
  const [feedback, setFeedback] = useState<{ error?: string; saved?: boolean }>({});
  const [pending, startTransition] = useTransition();
  const router = useRouter();

  const submit = form.handleSubmit((values) => {
    setFeedback({});
    form.clearErrors();
    const parsed = profileSchema.safeParse(values);
    if (!parsed.success) {
      parsed.error.issues.forEach((issue, index) => {
        form.setError(issue.path.join(".") as FieldPath<ProfileInput>, { message: issue.message }, { shouldFocus: index === 0 });
      });
      setFeedback({ error: "Periksa kembali bagian yang ditandai." });
      return;
    }

    startTransition(async () => {
      try {
        const result = await saveCandidateProfile(parsed.data, version);
        if ("error" in result) {
          if (result.field) form.setError(result.field as FieldPath<ProfileInput>, { message: result.error });
          setFeedback({ error: result.error });
          return;
        }
        setVersion(result.version);
        form.reset(result.values);
        if (onboarding) router.push("/dashboard");
        else setFeedback({ saved: true });
      } catch {
        setFeedback({ error: "Koneksi terputus saat menyimpan. Periksa koneksi Anda lalu coba lagi." });
      }
    });
  });

  return (
    <FormProvider {...form}>
      <form onSubmit={submit} className="profile-form" noValidate>
        <fieldset disabled={pending} className="profile-fields">
          <Section icon={<UserRound size={19} />} title="Informasi dasar" description="Gunakan nama dan kontak yang ingin Anda gunakan saat melamar.">
            <div className="field-grid">
              <Field name="fullName" label="Nama lengkap" required autoComplete="name" maxLength={120} />
              <div className="field"><label htmlFor="account-email">Email akun</label><input id="account-email" type="email" value={email} readOnly /><span className="field-hint">Mengikuti email yang Anda gunakan untuk masuk.</span></div>
              <Field name="phone" label="Nomor telepon" type="tel" autoComplete="tel" maxLength={32} />
              <Field name="experienceLevel" label="Tingkat pengalaman" choices={[["", "Pilih tingkat pengalaman"], ["fresh-graduate", "Fresh graduate"], ["experienced", "Berpengalaman"]]} />
              <Field name="city" label="Kota" autoComplete="address-level2" maxLength={100} />
              <Field name="province" label="Provinsi" autoComplete="address-level1" maxLength={100} />
              <Field name="linkedinUrl" label="URL LinkedIn" type="url" maxLength={500} placeholder="https://linkedin.com/in/…" />
              <Field name="portfolioUrl" label="URL portofolio" type="url" maxLength={500} placeholder="https://…" />
              <div className="field-full"><Field name="summary" label="Ringkasan profesional" multiline maxLength={2000} placeholder="Ceritakan singkat pengalaman dan keahlian Anda." /></div>
            </div>
          </Section>
          <EducationFields />
          <ExperienceSection />
          <Section icon={<Sparkles size={19} />} title="Keterampilan dan lainnya" description="Pisahkan setiap entri dengan koma.">
            <div className="field-grid">
              <div className="field-full"><Field name="skills" label="Keterampilan" placeholder="Excel, layanan pelanggan" maxLength={4920} /></div>
              <Field name="languages" label="Bahasa" placeholder="Indonesia, Inggris" maxLength={2460} />
              <Field name="certifications" label="Sertifikasi" maxLength={4860} />
            </div>
          </Section>
        </fieldset>
        {feedback.error && <Notice tone="error">{feedback.error}</Notice>}
        {feedback.saved && !form.formState.isDirty && <Notice tone="success">Perubahan profil tersimpan.</Notice>}
        <div className="form-actions">
          {onboarding && <Link href="/dashboard" className={buttonVariants({ variant: "ghost" })}>Isi nanti</Link>}
          <Button type="submit" disabled={pending}><Save size={17} /> {pending ? "Menyimpan…" : "Simpan profil"}</Button>
        </div>
      </form>
    </FormProvider>
  );
}
